// QR phone link: the phone opens a page served by the local dev server, sends its camera over
// WebRTC, and this side answers and exposes the received video as a regular MediaStream.
import type { PhoneCameraConnection } from './phoneCamera';

export interface PhoneQrLink {
  url: string;
  qr: string; // PNG data URL
}

export interface PhoneLinkSession {
  id: string;
  links: PhoneQrLink[];
}

const LOCAL_ONLY_MESSAGE =
  'La cámara por código QR solo funciona ejecutando la app en tu PC (npm run dev), no desde la web.';
const POLL_MS = 1000;
const CONNECT_TIMEOUT_MS = 20000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(path: string, init?: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`/phone-link${path}`, { cache: 'no-store', ...init });
  } catch {
    throw new Error('No se pudo contactar al servidor local. Ejecuta la app con "npm run dev".');
  }
  // The deployed site has no phone server and answers with the app's own page
  if (!res.headers.has('x-phone-cam-proxy')) throw new Error(LOCAL_ONLY_MESSAGE);
  return res;
}

async function errorText(res: Response, fallback: string): Promise<string> {
  return (await res.text().catch(() => '')) || fallback;
}

export async function createPhoneLink(): Promise<PhoneLinkSession> {
  const res = await request('/session', { method: 'POST' });
  if (!res.ok) throw new Error(await errorText(res, 'No se pudo crear el código QR'));
  return res.json();
}

export function cancelPhoneLink(id: string): void {
  void fetch(`/phone-link/session/${id}`, { method: 'DELETE' }).catch(() => {});
}

// Sends the whole answer in one message once every local address is known (no trickle ICE)
function waitForIceGathering(pc: RTCPeerConnection): Promise<void> {
  return new Promise((resolve) => {
    if (pc.iceGatheringState === 'complete') return resolve();
    const check = () => {
      if (pc.iceGatheringState !== 'complete') return;
      pc.removeEventListener('icegatheringstatechange', check);
      resolve();
    };
    pc.addEventListener('icegatheringstatechange', check);
    setTimeout(resolve, 3000);
  });
}

function waitForConnected(pc: RTCPeerConnection): Promise<void> {
  return new Promise((resolve, reject) => {
    const fail = () =>
      reject(new Error('No se pudo conectar con el celular. Revisa que el celular y el PC estén en la misma Wi-Fi.'));
    const timer = setTimeout(fail, CONNECT_TIMEOUT_MS);
    const check = () => {
      if (pc.connectionState === 'connected') {
        clearTimeout(timer);
        pc.removeEventListener('connectionstatechange', check);
        resolve();
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        clearTimeout(timer);
        pc.removeEventListener('connectionstatechange', check);
        fail();
      }
    };
    pc.addEventListener('connectionstatechange', check);
    check();
  });
}

// Waits for the phone to scan the QR and connect. Returns null if cancelled meanwhile.
export async function waitForPhoneCamera(
  sessionId: string,
  isCancelled: () => boolean,
  onDisconnect: (reason: string) => void
): Promise<PhoneCameraConnection | null> {
  let offerSdp: string | null = null;
  while (!offerSdp) {
    if (isCancelled()) {
      cancelPhoneLink(sessionId);
      return null;
    }
    const res = await request(`/session/${sessionId}/offer`);
    if (res.status === 200) {
      offerSdp = ((await res.json()) as { sdp: string }).sdp;
    } else if (res.ok) {
      await wait(POLL_MS);
    } else {
      throw new Error(await errorText(res, 'El código QR ya no es válido'));
    }
  }

  const pc = new RTCPeerConnection({ iceServers: [] });
  const fail = (err: unknown): never => {
    pc.close();
    cancelPhoneLink(sessionId);
    throw err;
  };

  try {
    const remoteStream = new Promise<MediaStream>((resolve) => {
      pc.addEventListener('track', (e) => resolve(e.streams[0] ?? new MediaStream([e.track])), { once: true });
    });
    await pc.setRemoteDescription({ type: 'offer', sdp: offerSdp });
    await pc.setLocalDescription(await pc.createAnswer());
    await waitForIceGathering(pc);

    const sent = await request(`/session/${sessionId}/answer`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sdp: pc.localDescription?.sdp }),
    });
    if (!sent.ok) throw new Error(await errorText(sent, 'No se pudo responder al celular'));

    await waitForConnected(pc);
    const stream = await remoteStream;

    if (isCancelled()) {
      pc.close();
      cancelPhoneLink(sessionId);
      return null;
    }

    // "disconnected" can recover on its own (Wi-Fi hiccup); only report it if it lasts
    let lostTimer: ReturnType<typeof setTimeout> | undefined;
    const lost = () => onDisconnect('Se perdió la conexión con el celular. Pulsa "Nuevo código QR" para reconectar.');
    pc.addEventListener('connectionstatechange', () => {
      clearTimeout(lostTimer);
      if (pc.connectionState === 'disconnected') lostTimer = setTimeout(lost, 4000);
      else if (pc.connectionState === 'failed') lost();
    });

    const stop = () => {
      clearTimeout(lostTimer);
      pc.close();
      stream.getTracks().forEach((track) => track.stop());
      cancelPhoneLink(sessionId);
    };
    return { stream, stop };
  } catch (err) {
    return fail(err);
  }
}
