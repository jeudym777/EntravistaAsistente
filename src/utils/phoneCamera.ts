// Reads a phone's MJPEG feed (DroidCam app, IP Webcam...) through the dev-server proxy and
// repaints each JPEG frame onto a canvas, exposing it as a regular MediaStream.

export interface PhoneCameraConnection {
  stream: MediaStream;
  stop: () => void;
}

const DEFAULT_PORT = '4747'; // DroidCam app
const DEFAULT_PATH = '/video';
const MAX_BUFFER_BYTES = 8 * 1024 * 1024;

// Accepts "192.168.1.50", "192.168.1.50:8080" or "http://192.168.1.50:4747/video"
export function buildPhoneCameraUrl(address: string): string {
  const cleaned = address.trim().replace(/^https?:\/\//i, '');
  const slash = cleaned.indexOf('/');
  const hostPart = slash === -1 ? cleaned : cleaned.slice(0, slash);
  const path = slash === -1 ? DEFAULT_PATH : cleaned.slice(slash);
  const host = hostPart.includes(':') ? hostPart : `${hostPart}:${DEFAULT_PORT}`;
  return `/phone-cam/${host}${path}`;
}

function findMarker(data: Uint8Array, marker: number, from: number): number {
  for (let i = from; i < data.length - 1; i++) {
    if (data[i] === 0xff && data[i + 1] === marker) return i;
  }
  return -1;
}

export async function openPhoneCamera(
  address: string,
  onDisconnect: (reason: string) => void
): Promise<PhoneCameraConnection> {
  const controller = new AbortController();
  let response: Response;
  try {
    response = await fetch(buildPhoneCameraUrl(address), { signal: controller.signal, cache: 'no-store' });
  } catch {
    throw new Error('No se pudo contactar al servidor local. Ejecuta la app con "npm run dev".');
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!response.ok) {
    const message = await response.text().catch(() => '');
    throw new Error(message || `El celular respondió ${response.status}`);
  }
  if (!response.headers.has('x-phone-cam-proxy')) {
    // The deployed site has no proxy and answers with the app's own page
    controller.abort();
    throw new Error('La cámara por IP solo funciona ejecutando la app en tu PC (npm run dev), no desde la web.');
  }
  if (contentType.includes('text/html') || !response.body) {
    // The phone answered with a web page instead of video, e.g. DroidCam's "busy" page
    const pageText = (await response.text().catch(() => ''))
      .replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (/busy/i.test(pageText)) {
      throw new Error(
        'DroidCam está ocupado: el celular ya envía video a otro programa (normalmente DroidCam Client en el PC). Ciérralo con File > Exit y pulsa Conectar de nuevo.'
      );
    }
    throw new Error(
      `El celular respondió con una página en vez de video${pageText ? ` ("${pageText.slice(0, 120)}")` : ''}. Revisa la dirección, por ejemplo 192.168.1.50:4747/video.`
    );
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    controller.abort();
    throw new Error('Canvas no disponible');
  }

  const reader = response.body.getReader();
  let buffer = new Uint8Array(0);
  let latestFrame: Uint8Array | null = null;
  let decoding = false;
  let stopped = false;
  let connected = false;
  const stream = canvas.captureStream(30);
  let resolveFirstFrame: () => void = () => {};
  let rejectFirstFrame: (err: Error) => void = () => {};
  const firstFrame = new Promise<void>((resolve, reject) => {
    resolveFirstFrame = resolve;
    rejectFirstFrame = reject;
  });

  // Decode only the newest frame so a slow decode never builds up a backlog
  const paintLatest = async () => {
    if (decoding || !latestFrame) return;
    decoding = true;
    const frame = latestFrame;
    latestFrame = null;
    try {
      const bitmap = await createImageBitmap(new Blob([frame as BlobPart], { type: 'image/jpeg' }));
      if (canvas.width !== bitmap.width || canvas.height !== bitmap.height) {
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
      }
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
      resolveFirstFrame();
    } catch {
      // A truncated frame: skip it and wait for the next one
    } finally {
      decoding = false;
      if (latestFrame) void paintLatest();
    }
  };

  const pump = async () => {
    try {
      while (!stopped) {
        const { done, value } = await reader.read();
        if (done) break;

        const next = new Uint8Array(buffer.length + value.length);
        next.set(buffer);
        next.set(value, buffer.length);
        buffer = next;

        // Split the byte stream into JPEGs by their start (FFD8) and end (FFD9) markers
        for (;;) {
          const start = findMarker(buffer, 0xd8, 0);
          if (start === -1) {
            buffer = buffer.slice(-1);
            break;
          }
          const end = findMarker(buffer, 0xd9, start + 2);
          if (end === -1) {
            buffer = buffer.slice(start);
            break;
          }
          latestFrame = buffer.slice(start, end + 2);
          buffer = buffer.slice(end + 2);
        }

        if (buffer.length > MAX_BUFFER_BYTES) {
          throw new Error('La transmisión no contiene imágenes JPEG');
        }
        void paintLatest();
      }
      if (!stopped) throw new Error('El celular cerró la transmisión');
    } catch (err) {
      if (stopped) return;
      const reason = err instanceof Error ? err.message : 'Conexión perdida';
      if (connected) {
        onDisconnect(`Se perdió la conexión con el celular: ${reason}`);
      } else {
        rejectFirstFrame(new Error(reason));
      }
    }
  };
  void pump();

  const stop = () => {
    stopped = true;
    controller.abort();
    stream.getTracks().forEach((track) => track.stop());
  };

  const timeout = setTimeout(() => rejectFirstFrame(new Error('El celular no envió video en 8 segundos')), 8000);
  try {
    await firstFrame;
  } catch (err) {
    stop();
    throw err;
  } finally {
    clearTimeout(timeout);
  }

  connected = true;
  return { stream, stop };
}
