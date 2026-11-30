import { useEffect, useRef, useState } from 'react';
import { useCamera, PHONE_CAMERA_ID, PHONE_QR_ID } from '../hooks/useCamera';
import { CameraIcon } from './Icons';

export default function CameraPanel() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [zoom, setZoom] = useState(1);
  const {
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
  } = useCamera(videoRef);

  // A phone's back camera shows text as-is; only a webcam facing you is mirrored
  const isPhone = selectedCameraId === PHONE_QR_ID || selectedCameraId === PHONE_CAMERA_ID;
  const qrLink = selectedCameraId === PHONE_QR_ID && !isEnabled ? phoneQrLinks?.[0] : undefined;

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(prev + 0.2, 3));
  };

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(prev - 0.2, 1));
  };

  const handleCapture = () => {
    try {
      const snapshotUrl = captureSnapshot(zoom, !isPhone);
      if (snapshotUrl) {
        downloadSnapshot(snapshotUrl);
      } else {
        alert('No se pudo capturar. Asegúrate de tener la cámara activa.');
      }
    } catch (err) {
      console.error('Capture error:', err);
      alert('Error capturando instantánea');
    }
  };

  if (!isSupported) {
    return (
      <div className="p-3 bg-obsidian-850 border border-gold-500/20 rounded-xl text-gray-400 text-xs flex items-center gap-2">
        <CameraIcon className="w-4 h-4 text-gold-400" />
        <span>Cámara web no soportada en este navegador</span>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {/* Camera Selector */}
      {cameras.length > 0 && !isEnabled && (
        <div>
          <label className="block text-[11px] font-semibold text-gray-400 mb-1 uppercase tracking-wider">
            Dispositivo de Cámara
          </label>
          <select
            value={selectedCameraId}
            onChange={(e) => {
              // Cancels a QR code still waiting for the phone
              disableCamera();
              setSelectedCameraId(e.target.value);
            }}
            className="w-full px-3 py-2 bg-obsidian-900 border border-gold-500/20 hover:border-gold-500/40 rounded-xl text-white text-xs focus:outline-none focus:border-gold-400 transition-colors"
          >
            {cameras.map((camera) => (
              <option key={camera.deviceId} value={camera.deviceId} className="bg-obsidian-900 text-white">
                {camera.label || `Cámara ${camera.deviceId.slice(0, 5)}...`}
              </option>
            ))}
          </select>
          {selectedCameraId === PHONE_CAMERA_ID && (
            <input
              value={phoneAddress}
              onChange={(e) => setPhoneAddress(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && enableCamera()}
              placeholder="IP del celular (DroidCam), ej. 192.168.1.50"
              inputMode="url"
              className="mt-1.5 w-full px-3 py-2 bg-obsidian-900 border border-gold-500/20 hover:border-gold-500/40 rounded-xl text-white text-xs font-mono placeholder:font-sans placeholder:text-gray-500 focus:outline-none focus:border-gold-400 transition-colors"
            />
          )}
        </div>
      )}

      {/* Video Preview */}
      <div
        className={`rounded-xl overflow-hidden bg-obsidian-950 border border-gold-500/30 relative flex items-center justify-center shadow-lg group ${
          qrLink ? 'py-3' : 'h-28'
        }`}
      >
        {qrLink ? (
          <div className="flex flex-col items-center gap-2 px-3 text-center">
            <div className="bg-white p-1.5 rounded-xl">
              <img src={qrLink.qr} alt="Código QR para conectar el celular" className="w-36 h-36" />
            </div>
            <span className="text-[11px] text-gray-400">
              Escanéalo con el celular (misma Wi-Fi). Si avisa "conexión no privada", toca Avanzado → Continuar.
            </span>
          </div>
        ) : isEnabled && stream ? (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
              style={{ transform: `${isPhone ? '' : 'scaleX(-1) '}scale(${zoom})` }}
            />
            {/* Viewfinder gold corners */}
            <div className="absolute top-2 left-2 w-3 h-3 border-t-2 border-l-2 border-gold-400 pointer-events-none" />
            <div className="absolute top-2 right-2 w-3 h-3 border-t-2 border-r-2 border-gold-400 pointer-events-none" />
            <div className="absolute bottom-2 left-2 w-3 h-3 border-b-2 border-l-2 border-gold-400 pointer-events-none" />
            <div className="absolute bottom-2 right-2 w-3 h-3 border-b-2 border-r-2 border-gold-400 pointer-events-none" />
            
            <div className="absolute top-2 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-black/70 backdrop-blur-sm rounded-full text-[10px] text-emerald-400 flex items-center gap-1 border border-emerald-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>EN VIVO</span>
            </div>
          </>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-obsidian-900/60 text-gray-500">
            <CameraIcon className="w-6 h-6 text-gold-400/40 mb-1" />
            <span className="text-[11px] text-gray-400">Cámara Inactiva</span>
          </div>
        )}
      </div>

      {/* Zoom Controls */}
      {isEnabled && stream && (
        <div className="flex items-center justify-between gap-2 p-1.5 bg-obsidian-850 border border-gold-500/20 rounded-xl text-xs">
          <button
            onClick={handleZoomOut}
            disabled={zoom <= 1}
            className="px-2.5 py-1 bg-obsidian-800 hover:bg-obsidian-750 disabled:opacity-40 text-gold-300 rounded-lg text-xs transition-colors"
          >
            −
          </button>
          <span className="text-[11px] font-mono text-gold-300 font-semibold">{zoom.toFixed(1)}x Zoom</span>
          <button
            onClick={handleZoomIn}
            disabled={zoom >= 3}
            className="px-2.5 py-1 bg-obsidian-800 hover:bg-obsidian-750 disabled:opacity-40 text-gold-300 rounded-lg text-xs transition-colors"
          >
            +
          </button>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="p-2.5 bg-red-950/60 border border-red-500/30 rounded-xl text-red-300 text-xs">
          {error}
        </div>
      )}

      {/* Snapshot Preview */}
      {snapshot && (
        <div className="rounded-xl overflow-hidden bg-obsidian-950 border border-gold-500/30 h-20 shadow-md">
          <img src={snapshot} alt="Snapshot" className="w-full h-full object-cover" />
        </div>
      )}

      {/* Camera Action Buttons */}
      <div className="flex gap-2">
        {!isEnabled ? (
          <button
            onClick={enableCamera}
            className="flex-1 py-2 px-3 btn-gold-primary rounded-xl text-xs flex items-center justify-center gap-1.5"
          >
            <CameraIcon className="w-3.5 h-3.5" />
            <span>Activar Cámara</span>
          </button>
        ) : (
          <>
            <button
              onClick={handleCapture}
              className="flex-1 py-2 px-3 btn-gold-primary rounded-xl text-xs flex items-center justify-center gap-1.5"
            >
              <span>📸 Capturar</span>
            </button>
            <button
              onClick={disableCamera}
              className="py-2 px-3 bg-obsidian-800 hover:bg-red-950/40 text-gray-400 hover:text-red-400 border border-white/10 hover:border-red-500/30 rounded-xl text-xs transition-colors"
            >
              Desactivar
            </button>
          </>
        )}
      </div>
    </div>
  );
}
