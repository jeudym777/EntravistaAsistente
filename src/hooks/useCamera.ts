import { useState, useCallback, useRef, useEffect } from 'react';
import { openPhoneCamera, type PhoneCameraConnection } from '../utils/phoneCamera';
import { createPhoneLink, cancelPhoneLink, waitForPhoneCamera, type PhoneQrLink } from '../utils/phoneLink';

export interface CameraDevice {
  deviceId: string;
  label: string;
}

// Pseudo-devices listed with the webcams. QR: the phone's browser sends its camera over WebRTC.
// IP: streams the DroidCam app's own camera server over Wi-Fi.
export const PHONE_QR_ID = 'phone-qr';
export const PHONE_CAMERA_ID = 'phone-ip';
const PHONE_OPTIONS: CameraDevice[] = [
  { deviceId: PHONE_QR_ID, label: '📱 Celular con código QR (sin apps)' },
  { deviceId: PHONE_CAMERA_ID, label: '📱 Celular con DroidCam (IP)' },
];
const PHONE_ADDRESS_KEY = 'phone-camera-address';

function loadPhoneAddress(): string {
  try {
    return localStorage.getItem(PHONE_ADDRESS_KEY) ?? '';
  } catch {
    return '';
  }
}

interface FrameSize {
  width: number;
  height: number;
}

// Virtual/phone cameras (DroidCam, Iriun, EpocCam...) only deliver the resolution set in their
// PC client. Requesting a different size gives a solid green image, so try their native size first.
const VIRTUAL_CAMERA_PATTERN = /droidcam|iriun|epoccam|ivcam|camo|obs|virtual/i;
const DEFAULT_SIZES: FrameSize[] = [
  { width: 1280, height: 720 },
  { width: 640, height: 480 },
  { width: 1920, height: 1080 },
];
const VIRTUAL_CAMERA_SIZES: FrameSize[] = [
  { width: 640, height: 480 },
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
];

const GREEN_FRAME_HINT =
  'La cámara envía una imagen verde: DroidCam Client no está pasando video a "DroidCam Video". Ciérralo con File > Exit (no solo la ventana), ábrelo de nuevo y recarga esta página. Si sigue verde, reinicia el PC.';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Samples a tiny frame and reports whether most of it is saturated green (empty YUV buffer)
function isGreenFrame(video: HTMLVideoElement): boolean {
  const w = 32;
  const h = 24;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;

  ctx.drawImage(video, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  let greenPixels = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    if (g > 80 && g > r * 2 && g > b * 2) greenPixels++;
  }
  return greenPixels / (w * h) > 0.6;
}

async function streamLooksGreen(mediaStream: MediaStream): Promise<boolean> {
  const probe = document.createElement('video');
  probe.muted = true;
  probe.playsInline = true;
  probe.srcObject = mediaStream;

  try {
    await probe.play();
    await wait(400);
    if (!probe.videoWidth || !isGreenFrame(probe)) return false;

    // Confirm over a couple more frames so a single slow first frame isn't a false positive
    for (let i = 0; i < 2; i++) {
      await wait(400);
      if (!isGreenFrame(probe)) return false;
    }
    return true;
  } catch {
    return false;
  } finally {
    probe.pause();
    probe.srcObject = null;
  }
}

export function useCamera(externalVideoRef?: React.MutableRefObject<HTMLVideoElement | null>) {
  const internalVideoRef = useRef<HTMLVideoElement>(null);
  const videoRef = externalVideoRef || internalVideoRef;

  const [isSupported] = useState(
    () => !!(navigator.mediaDevices?.getUserMedia)
  );
  const [isEnabled, setIsEnabled] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const camerasRef = useRef<CameraDevice[]>([]);
  // Bumped on every enable/disable so a slower, superseded enable can discard its stream
  const requestIdRef = useRef(0);
  const [phoneAddress, setPhoneAddressState] = useState(loadPhoneAddress);
  // Read through a ref so typing the IP doesn't recreate enableCamera (which would reconnect)
  const phoneAddressRef = useRef(phoneAddress);
  const phoneConnectionRef = useRef<PhoneCameraConnection | null>(null);
  // QR codes to show while waiting for the phone to scan one (one per PC network address)
  const [phoneQrLinks, setPhoneQrLinks] = useState<PhoneQrLink[] | null>(null);

  const setPhoneAddress = useCallback((address: string) => {
    phoneAddressRef.current = address;
    setPhoneAddressState(address);
    try {
      localStorage.setItem(PHONE_ADDRESS_KEY, address.trim());
    } catch {
      // Storage unavailable (private mode): the IP just won't be remembered
    }
  }, []);

  // List available cameras
  const listCameras = useCallback(async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices
        .filter((device) => device.kind === 'videoinput')
        .map((device) => ({
          deviceId: device.deviceId,
          label: device.label || `Camera ${device.deviceId.slice(0, 5)}`,
        }));
      
      const options = [...videoDevices, ...PHONE_OPTIONS];
      camerasRef.current = options;
      setCameras(options);
      if (!selectedCameraId) {
        setSelectedCameraId(options[0].deviceId);
      }
    } catch (err) {
      console.error('Failed to enumerate devices:', err);
    }
  }, [selectedCameraId]);

  // List cameras on mount
  useEffect(() => {
    listCameras();
    
    // Listen for device changes (camera connected/disconnected)
    const handleDeviceChange = () => {
      listCameras();
    };
    
    navigator.mediaDevices?.addEventListener('devicechange', handleDeviceChange);
    return () => {
      navigator.mediaDevices?.removeEventListener('devicechange', handleDeviceChange);
    };
  }, [listCameras]);

  const enableCamera = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const isStale = () => requestId !== requestIdRef.current;
    setError(null);

    const showPhoneConnection = (connection: PhoneCameraConnection) => {
      phoneConnectionRef.current = connection;
      setStream(connection.stream);
      setIsEnabled(true);
      if (videoRef.current) {
        videoRef.current.srcObject = connection.stream;
      }
    };

    if (selectedCameraId === PHONE_QR_ID) {
      // A new code replaces any phone link that is still open
      phoneConnectionRef.current?.stop();
      phoneConnectionRef.current = null;
      setPhoneQrLinks(null);
      try {
        const session = await createPhoneLink();
        if (isStale()) {
          cancelPhoneLink(session.id);
          return;
        }
        setPhoneQrLinks(session.links);

        let connection: PhoneCameraConnection | null = null;
        connection = await waitForPhoneCamera(session.id, isStale, (reason) => {
          // Report only for the link still on screen, not one already replaced
          if (connection && phoneConnectionRef.current === connection) setError(reason);
        });
        if (!connection) return; // Cancelled: another camera or a new code was requested
        setPhoneQrLinks(null);
        showPhoneConnection(connection);
      } catch (err) {
        if (isStale()) return;
        setPhoneQrLinks(null);
        setError(err instanceof Error ? err.message : 'No se pudo conectar con el celular');
        setIsEnabled(false);
      }
      return;
    }

    if (selectedCameraId === PHONE_CAMERA_ID) {
      const address = phoneAddressRef.current.trim();
      if (!address) {
        setError('Escribe la IP del celular (la muestra la app DroidCam) y pulsa Conectar.');
        setIsEnabled(false);
        return;
      }
      // Reconnecting (e.g. a new IP) replaces any link that is still open
      phoneConnectionRef.current?.stop();
      phoneConnectionRef.current = null;
      // DroidCam serves a single viewer: let an immediately superseded call (StrictMode
      // double effects) drop out before it can take that slot
      await wait(150);
      if (isStale()) return;
      try {
        let connection: PhoneCameraConnection | null = null;
        connection = await openPhoneCamera(address, (reason) => {
          // Report only for the link still on screen, not one already replaced
          if (connection && phoneConnectionRef.current === connection) setError(reason);
        });
        if (isStale()) {
          connection.stop();
          return;
        }
        showPhoneConnection(connection);
      } catch (err) {
        if (isStale()) return;
        setError(err instanceof Error ? err.message : 'No se pudo conectar al celular');
        setIsEnabled(false);
      }
      return;
    }

    const label = camerasRef.current.find((camera) => camera.deviceId === selectedCameraId)?.label ?? '';
    const sizes = VIRTUAL_CAMERA_PATTERN.test(label) ? VIRTUAL_CAMERA_SIZES : DEFAULT_SIZES;

    let mediaStream: MediaStream | null = null;
    let firstError: unknown = null;
    let isGreen = false;

    // Try each resolution until one delivers a real image instead of a green frame
    for (const size of sizes) {
      mediaStream?.getTracks().forEach((track) => track.stop());
      mediaStream = null;
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: {
            deviceId: selectedCameraId ? { exact: selectedCameraId } : undefined,
            width: { ideal: size.width },
            height: { ideal: size.height },
          },
          audio: false,
        });
      } catch (err) {
        firstError ??= err;
        continue;
      }

      isGreen = await streamLooksGreen(mediaStream);
      if (isStale()) {
        mediaStream.getTracks().forEach((track) => track.stop());
        return;
      }
      if (!isGreen) break;
      console.warn(`Camera returned green frames at ${size.width}x${size.height}, trying next resolution`);
    }

    if (isStale()) return;

    if (!mediaStream) {
      const errorMsg =
        firstError instanceof Error ? firstError.message : 'Failed to access camera';
      setError(errorMsg);
      setIsEnabled(false);
      return;
    }

    if (isGreen) {
      setError(GREEN_FRAME_HINT);
    }

    setStream(mediaStream);
    setIsEnabled(true);

    if (videoRef.current) {
      videoRef.current.srcObject = mediaStream;
    }

    // Device labels are only exposed after permission is granted
    listCameras();
  }, [selectedCameraId, listCameras]);

  const disableCamera = useCallback(() => {
    requestIdRef.current++;
    setPhoneQrLinks(null);
    // Only close the phone link this stream came from: stale callers hold an older (null) stream
    if (stream && phoneConnectionRef.current?.stream === stream) {
      phoneConnectionRef.current.stop();
      phoneConnectionRef.current = null;
    }
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
      setIsEnabled(false);
      setSnapshot(null);
    }
  }, [stream]);

  // On unmount: stop waiting for a QR scan and close any phone link still open
  useEffect(() => {
    // The latest values are wanted here, so keep the ref objects rather than their contents
    const requestIds = requestIdRef;
    const phoneConnection = phoneConnectionRef;
    return () => {
      requestIds.current++;
      phoneConnection.current?.stop();
      phoneConnection.current = null;
    };
  }, []);

  const captureSnapshot = useCallback((zoom: number = 1, mirror: boolean = true): string | null => {
    try {
      if (!videoRef.current) {
        console.error('Video ref not available');
        return null;
      }

      if (videoRef.current.videoWidth === 0 || videoRef.current.videoHeight === 0) {
        console.error('Video dimensions invalid:', videoRef.current.videoWidth, videoRef.current.videoHeight);
        return null;
      }

      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        console.error('Failed to get canvas context');
        return null;
      }

      // Apply flip and zoom centered on canvas
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.scale(mirror ? -zoom : zoom, zoom);
      ctx.translate(-canvas.width / 2, -canvas.height / 2);
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      ctx.restore();
      
      const snapshotUrl = canvas.toDataURL('image/jpeg', 0.95);
      setSnapshot(snapshotUrl);
      return snapshotUrl;
    } catch (err) {
      console.error('Failed to capture snapshot:', err);
      return null;
    }
  }, []);

  const downloadSnapshot = useCallback((snapshotUrl: string) => {
    try {
      const link = document.createElement('a');
      link.href = snapshotUrl;
      link.download = `snapshot-${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`;
      link.style.display = 'none';
      
      document.body.appendChild(link);
      
      // Trigger download
      setTimeout(() => {
        link.click();
        document.body.removeChild(link);
      }, 0);
    } catch (err) {
      console.error('Failed to download snapshot:', err);
    }
  }, []);

  return {
    isSupported,
    isEnabled,
    stream,
    snapshot,
    cameras,
    selectedCameraId,
    enableCamera,
    disableCamera,
    captureSnapshot,
    downloadSnapshot,
    setSelectedCameraId,
    phoneAddress,
    setPhoneAddress,
    phoneQrLinks,
    error,
  };
}
