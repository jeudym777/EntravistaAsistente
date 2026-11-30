import { useEffect, useRef, useState } from 'react';
import { useCamera, PHONE_CAMERA_ID, PHONE_QR_ID } from '../hooks/useCamera';
import { FILTER_PRESETS } from '../utils/imageUtils';
import { CameraIcon, RefreshCwIcon } from './Icons';

interface ImageFilters {
  brightness: number;
  contrast: number;
  saturation: number;
  hue: number;
  blur: number;
  exposureTime: number;
  gain: number;
}

export default function CameraCapturePage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1);
  const [isMirrored, setIsMirrored] = useState(true);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [isCapturing, setIsCapturing] = useState(false);
  const [activeTab, setActiveTab] = useState<'adjust' | 'presets'>('adjust');

  const [filters, setFilters] = useState<ImageFilters>({
    brightness: 100,
    contrast: 100,
    saturation: 100,
    hue: 0,
    blur: 0,
    exposureTime: 100,
    gain: 100,
  });

  const {
    isSupported,
    isEnabled,
    stream,
    cameras,
    selectedCameraId,
    enableCamera,
    disableCamera,
    setSelectedCameraId,
    phoneAddress,
    setPhoneAddress,
    phoneQrLinks,
    error,
  } = useCamera(videoRef);

  const isPhoneSelected = selectedCameraId === PHONE_CAMERA_ID;
  const isPhoneQrSelected = selectedCameraId === PHONE_QR_ID;
  // The PC may have several network addresses: one QR each, the first is the likeliest
  const [qrIndex, setQrIndex] = useState(0);
  const qrLink = phoneQrLinks?.[Math.min(qrIndex, phoneQrLinks.length - 1)];

  // A webcam faces you, so it's mirrored by default; a phone's back camera shows text as-is
  const handleCameraChange = (cameraId: string) => {
    setSelectedCameraId(cameraId);
    setIsMirrored(cameraId !== PHONE_QR_ID && cameraId !== PHONE_CAMERA_ID);
  };

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  // While connected, disabling lets the auto-enable effect below reconnect with the new IP
  const handlePhoneConnect = () => {
    if (isEnabled) {
      disableCamera();
    } else {
      enableCamera();
    }
  };

  // Auto-enable camera on mount
  useEffect(() => {
    if (isSupported && !isEnabled) {
      enableCamera();
    }

    return () => {
      disableCamera();
    };
  }, [isSupported, isEnabled, enableCamera, disableCamera]);

  const getFilterStyle = () => {
    const translatePart = zoom > 1 ? `translate(${panX}px, ${panY}px)` : '';
    const mirrorPart = isMirrored ? 'scaleX(-1) ' : '';
    const flipPart = isFlipped ? 'scaleY(-1) ' : '';
    return {
      filter: `brightness(${filters.brightness}%) contrast(${filters.contrast}%) saturate(${filters.saturation}%) hue-rotate(${filters.hue}deg) blur(${filters.blur}px)`,
      transform: `${mirrorPart}${flipPart}scale(${zoom}) ${translatePart}`,
    };
  };

  const handleCapture = () => {
    if (!videoRef.current || !canvasRef.current) return;

    try {
      setIsCapturing(true);
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = videoRef.current.videoWidth || 1280;
      canvas.height = videoRef.current.videoHeight || 720;

      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);

      ctx.scale(isMirrored ? -zoom : zoom, isFlipped ? -zoom : zoom);

      ctx.translate(-canvas.width / 2, -canvas.height / 2);
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      applyFiltersToCanvas(imageData, filters);
      ctx.putImageData(imageData, 0, 0);
      ctx.restore();

      canvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `aurum-vision-${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
        }
        setIsCapturing(false);
      }, 'image/jpeg', 0.95);
    } catch (err) {
      console.error('Capture error:', err);
      setIsCapturing(false);
      alert('Error capturando imagen');
    }
  };

  const applyFiltersToCanvas = (imageData: ImageData, filters: ImageFilters) => {
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      r = Math.min(255, (r * filters.exposureTime) / 100);
      g = Math.min(255, (g * filters.exposureTime) / 100);
      b = Math.min(255, (b * filters.exposureTime) / 100);

      r = Math.min(255, (r * filters.gain) / 100);
      g = Math.min(255, (g * filters.gain) / 100);
      b = Math.min(255, (b * filters.gain) / 100);

      r = Math.min(255, (r * filters.brightness) / 100);
      g = Math.min(255, (g * filters.brightness) / 100);
      b = Math.min(255, (b * filters.brightness) / 100);

      const contrast = (filters.contrast - 100) / 100;
      r = Math.min(255, Math.max(0, r + (r - 128) * contrast));
      g = Math.min(255, Math.max(0, g + (g - 128) * contrast));
      b = Math.min(255, Math.max(0, b + (b - 128) * contrast));

      const [h, s, l] = rgbToHsl(r, g, b);
      const newS = Math.min(100, (s * filters.saturation) / 100);
      const newH = (h + filters.hue) % 360;
      const [newR, newG, newB] = hslToRgb(newH, newS, l);

      data[i] = newR;
      data[i + 1] = newG;
      data[i + 2] = newB;
    }
  };

  const rgbToHsl = (r: number, g: number, b: number): [number, number, number] => {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r:
          h = (g - b) / d + (g < b ? 6 : 0);
          break;
        case g:
          h = (b - r) / d + 2;
          break;
        case b:
          h = (r - g) / d + 4;
          break;
      }
      h /= 6;
    }
    return [h * 360, s * 100, l * 100];
  };

  const hslToRgb = (h: number, s: number, l: number): [number, number, number] => {
    h = (h % 360) / 360;
    s = s / 100;
    l = l / 100;
    let r, g, b;

    if (s === 0) {
      r = g = b = l;
    } else {
      const hue2rgb = (p: number, q: number, t: number) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1 / 3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1 / 3);
    }
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
  };

  const handleResetFilters = () => {
    setFilters({
      brightness: 100,
      contrast: 100,
      saturation: 100,
      hue: 0,
      blur: 0,
      exposureTime: 100,
      gain: 100,
    });
  };

  const handlePan = (direction: 'up' | 'down' | 'left' | 'right') => {
    const panSpeed = 20;
    switch (direction) {
      case 'up':
        setPanY((prev) => prev + panSpeed);
        break;
      case 'down':
        setPanY((prev) => prev - panSpeed);
        break;
      case 'left':
        setPanX((prev) => prev + panSpeed);
        break;
      case 'right':
        setPanX((prev) => prev - panSpeed);
        break;
    }
  };

  if (!isSupported) {
    return (
      <div className="w-full h-screen flex items-center justify-center bg-obsidian-950 p-4">
        <div className="p-6 bg-obsidian-900 border border-gold-500/30 rounded-2xl text-center max-w-md shadow-gold-md">
          <CameraIcon className="w-10 h-10 text-gold-400 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-gold-200 mb-1">Cámara No Disponible</h2>
          <p className="text-xs text-gray-400">
            Tu navegador o sistema operativo no permite el acceso directo a la cámara.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full bg-obsidian-950 flex flex-col overflow-hidden text-gray-200 font-sans">
      {/* Vision Studio Subheader */}
      <div className="bg-obsidian-900/90 border-b border-white/[0.08] px-4 py-3 flex flex-wrap items-center justify-between gap-3 backdrop-blur-md z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center shadow-gold-sm">
            <CameraIcon className="w-4 h-4 text-gold-400" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-gold-gradient tracking-tight">
              Estudio de Visión & Calibración
            </h1>
            <p className="text-[11px] text-gray-500">
              Ajusta iluminación, contraste y enfoque para tu entrevista
            </p>
          </div>
        </div>

        {/* Camera Selector */}
        {cameras.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {isPhoneSelected && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handlePhoneConnect();
                }}
                className="flex items-center gap-2"
              >
                <input
                  value={phoneAddress}
                  onChange={(e) => setPhoneAddress(e.target.value)}
                  placeholder="IP del celular, ej. 192.168.1.50"
                  inputMode="url"
                  className="w-52 px-3 py-1.5 bg-obsidian-800 border border-gold-500/20 hover:border-gold-500/40 rounded-xl text-white text-xs font-mono placeholder:font-sans placeholder:text-gray-500 focus:outline-none focus:border-gold-400 transition-colors"
                />
                <button type="submit" className="px-3 py-1.5 btn-gold-primary rounded-xl text-xs font-semibold">
                  Conectar
                </button>
              </form>
            )}
            {isPhoneQrSelected && (
              <button
                onClick={handlePhoneConnect}
                className="px-3 py-1.5 bg-obsidian-800 border border-gold-500/30 hover:border-gold-400 text-gold-300 rounded-xl text-xs font-semibold transition-colors"
              >
                Nuevo código QR
              </button>
            )}
            <select
              value={selectedCameraId}
              onChange={(e) => handleCameraChange(e.target.value)}
              className="px-3 py-1.5 bg-obsidian-800 border border-gold-500/20 hover:border-gold-500/40 rounded-xl text-white text-xs focus:outline-none focus:border-gold-400 transition-colors"
            >
              {cameras.map((camera) => (
                <option key={camera.deviceId} value={camera.deviceId} className="bg-obsidian-900">
                  {camera.label || 'Cámara Externa'}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Main Studio Deck */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-4 p-3 sm:p-5 overflow-y-auto lg:overflow-hidden">
        {/* Left: Viewfinder Display */}
        <div className="flex-1 flex flex-col gap-3 min-w-0 lg:min-h-0">
          {/* Desktop: the video shrinks so the toolbar always fits. Phones: fixed height and the page scrolls */}
          <div className="flex-none h-[45vh] lg:flex-1 lg:h-auto min-h-[200px] rounded-2xl overflow-hidden bg-obsidian-900 border border-gold-500/30 shadow-2xl relative flex items-center justify-center group">
            {isEnabled && stream ? (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-contain"
                  style={getFilterStyle()}
                />

                {/* Viewfinder HUD Framing */}
                <div className="absolute top-4 left-4 w-6 h-6 border-t-2 border-l-2 border-gold-400 pointer-events-none" />
                <div className="absolute top-4 right-4 w-6 h-6 border-t-2 border-r-2 border-gold-400 pointer-events-none" />
                <div className="absolute bottom-4 left-4 w-6 h-6 border-b-2 border-l-2 border-gold-400 pointer-events-none" />
                <div className="absolute bottom-4 right-4 w-6 h-6 border-b-2 border-r-2 border-gold-400 pointer-events-none" />

                {/* Rule of Thirds Grid */}
                {showGrid && (
                  <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none border border-gold-500/10">
                    <div className="border-r border-b border-gold-400/20" />
                    <div className="border-r border-b border-gold-400/20" />
                    <div className="border-b border-gold-400/20" />
                    <div className="border-r border-b border-gold-400/20" />
                    <div className="border-r border-b border-gold-400/20" />
                    <div className="border-b border-gold-400/20" />
                    <div className="border-r border-gold-400/20" />
                    <div className="border-r border-gold-400/20" />
                    <div />
                  </div>
                )}

                {/* Live Badge */}
                <div className="absolute top-4 left-12 flex items-center gap-2 bg-obsidian-950/80 backdrop-blur-md px-3 py-1 rounded-full border border-gold-500/30">
                  <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
                  <span className="text-[10px] font-bold text-gold-300 uppercase tracking-widest font-mono">
                    SENSOR ACTIVO • {zoom.toFixed(1)}X
                  </span>
                </div>

                {/* Shutter flash animation */}
                {isCapturing && (
                  <div className="absolute inset-0 bg-white/40 animate-pulse pointer-events-none" />
                )}
              </>
            ) : isPhoneQrSelected ? (
              // m-auto (not items-center) keeps the top reachable when the content is taller than the box
              <div className="w-full h-full overflow-y-auto p-4 sm:p-6 flex">
                {qrLink && phoneQrLinks ? (
                  <div className="m-auto flex flex-col lg:flex-row items-center gap-5 max-w-2xl">
                    <div className="bg-white p-2.5 rounded-2xl shadow-gold-sm flex-shrink-0">
                      <img src={qrLink.qr} alt="Código QR para conectar el celular" className="w-40 h-40 sm:w-52 sm:h-52" />
                    </div>
                    <div className="text-xs text-gray-400 space-y-2">
                      <p className="text-sm font-semibold text-gold-300">Escanea con la cámara del celular</p>
                      <p>1. Conecta el celular a la misma Wi-Fi que este PC.</p>
                      <p>2. Escanea el código y abre el enlace.</p>
                      <p>
                        3. Si dice "La conexión no es privada", toca <span className="text-gray-200">Configuración avanzada → Continuar</span>.
                        Es tu propio PC y solo pasa la primera vez.
                      </p>
                      <p>4. Permite el uso de la cámara: el video aparecerá aquí.</p>
                      <p className="font-mono text-[10px] text-gray-500 break-all">{qrLink.url}</p>
                      {phoneQrLinks.length > 1 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>¿No abre? Prueba otra red del PC:</span>
                          {phoneQrLinks.map((link, index) => (
                            <button
                              key={link.url}
                              onClick={() => setQrIndex(index)}
                              className={`px-2 py-0.5 rounded-lg border font-mono text-[10px] ${
                                link === qrLink ? 'border-gold-400 text-gold-200' : 'border-white/10 text-gray-400 hover:text-white'
                              }`}
                            >
                              {new URL(link.url).hostname}
                            </button>
                          ))}
                        </div>
                      )}
                      <p className="text-gray-500">
                        Si el celular no logra abrir la página, permite "Node.js" en el Firewall de Windows (redes privadas).
                      </p>
                    </div>
                  </div>
                ) : error ? (
                  <div className="m-auto text-center text-xs text-gray-400 space-y-3">
                    <p>No hay conexión con el celular.</p>
                    <button onClick={handlePhoneConnect} className="px-4 py-2 btn-gold-primary rounded-xl text-xs font-semibold">
                      Nuevo código QR
                    </button>
                  </div>
                ) : (
                  <div className="m-auto flex flex-col items-center text-gray-500">
                    <RefreshCwIcon className="w-8 h-8 text-gold-400 animate-spin mb-2" />
                    <p className="text-xs text-gold-300">Generando código QR...</p>
                  </div>
                )}
              </div>
            ) : isPhoneSelected ? (
              <div className="max-w-sm p-5 text-xs text-gray-400 space-y-2">
                <p className="text-sm font-semibold text-gold-300">Conecta tu celular por Wi-Fi</p>
                <p>1. Abre DroidCam en el celular, en la misma red Wi-Fi que este PC.</p>
                <p>2. Escribe arriba la IP que muestra la app y pulsa Conectar.</p>
                <p>3. Cierra DroidCam Client en el PC: el celular solo admite una conexión a la vez.</p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-gray-500">
                <RefreshCwIcon className="w-8 h-8 text-gold-400 animate-spin mb-2" />
                <p className="text-xs text-gold-300">Iniciando sensor de cámara...</p>
              </div>
            )}
          </div>

          {/* Quick Toolbar under Viewfinder */}
          <div className="flex-shrink-0 flex flex-wrap items-center gap-2">
            <button
              onClick={handleCapture}
              disabled={!isEnabled || isCapturing}
              className="basis-full sm:basis-auto sm:flex-1 btn-gold-primary py-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
            >
              <CameraIcon className="w-4 h-4" />
              <span>{isCapturing ? 'Procesando...' : 'Capturar Imagen HD'}</span>
            </button>

            <button
              onClick={() => setIsMirrored(!isMirrored)}
              className="flex-1 sm:flex-none px-3.5 py-3 bg-obsidian-850 hover:bg-obsidian-800 text-gold-300 border border-white/10 hover:border-gold-500/30 rounded-xl transition-all text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
              title="Espejo horizontal"
            >
              <span>{isMirrored ? '🪞 Modo Espejo' : '📷 Normal'}</span>
            </button>

            <button
              onClick={() => setIsFlipped(!isFlipped)}
              className={`flex-1 sm:flex-none px-3.5 py-3 rounded-xl border text-xs font-semibold whitespace-nowrap transition-all ${
                isFlipped
                  ? 'bg-gold-500/20 border-gold-400 text-gold-200'
                  : 'bg-obsidian-850 border-white/10 text-gray-400 hover:text-white'
              }`}
              title="Voltear la imagen de arriba a abajo (cámara de cabeza)"
            >
              ↕ Invertir
            </button>

            <button
              onClick={() => setShowGrid(!showGrid)}
              className={`flex-1 sm:flex-none px-3.5 py-3 rounded-xl border text-xs font-semibold whitespace-nowrap transition-all ${
                showGrid
                  ? 'bg-gold-500/20 border-gold-400 text-gold-200'
                  : 'bg-obsidian-850 border-white/10 text-gray-400 hover:text-white'
              }`}
              title="Alternar cuadrícula de tercios"
            >
              # Guía
            </button>
          </div>
        </div>

        {/* Right: Studio Adjustments Drawer */}
        <div className="w-full lg:w-80 bg-obsidian-900/80 border border-white/[0.08] rounded-2xl p-4 flex flex-col max-h-[40vh] lg:max-h-full overflow-y-auto">
          {/* Tabs */}
          <div className="flex border-b border-white/[0.08] pb-3 mb-4 gap-2">
            <button
              onClick={() => setActiveTab('adjust')}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'adjust'
                  ? 'bg-gold-500/20 text-gold-200 border border-gold-500/30'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Ajustes Manuales
            </button>
            <button
              onClick={() => setActiveTab('presets')}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'presets'
                  ? 'bg-gold-500/20 text-gold-200 border border-gold-500/30'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Filtros Pro
            </button>
          </div>

          {error && (
            <div className="mb-4 p-2.5 bg-red-950/60 border border-red-500/30 rounded-xl text-red-300 text-xs">
              {error}
            </div>
          )}

          {activeTab === 'adjust' ? (
            <div className="space-y-4">
              {/* Zoom Control */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-gray-300">Ampliación (Zoom)</span>
                  <span className="font-mono text-gold-300 text-[11px] font-bold">
                    {zoom.toFixed(1)}x
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="4"
                  step="0.1"
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-obsidian-750 rounded-lg appearance-none cursor-pointer accent-amber-400"
                />
                <div className="flex gap-1.5 pt-1">
                  {[1, 1.5, 2, 3].map((z) => (
                    <button
                      key={z}
                      onClick={() => setZoom(z)}
                      className={`flex-1 py-1 text-[11px] rounded-lg font-mono transition-colors ${
                        zoom === z
                          ? 'bg-gold-500 text-obsidian-950 font-bold'
                          : 'bg-obsidian-800 text-gray-400 hover:text-white'
                      }`}
                    >
                      {z}x
                    </button>
                  ))}
                </div>
              </div>

              {/* Pan Controls (When zoomed) */}
              {zoom > 1 && (
                <div className="p-3 bg-obsidian-850 border border-gold-500/20 rounded-xl space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-gold-300">Desplazamiento Óptico</span>
                    <button
                      onClick={() => {
                        setPanX(0);
                        setPanY(0);
                      }}
                      className="text-[10px] text-gray-400 hover:text-white"
                    >
                      Centrar
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 max-w-[120px] mx-auto">
                    <div />
                    <button
                      onClick={() => handlePan('up')}
                      className="p-1.5 bg-obsidian-800 hover:bg-gold-500/20 text-gold-300 rounded text-center font-bold text-xs"
                    >
                      ▲
                    </button>
                    <div />
                    <button
                      onClick={() => handlePan('left')}
                      className="p-1.5 bg-obsidian-800 hover:bg-gold-500/20 text-gold-300 rounded text-center font-bold text-xs"
                    >
                      ◀
                    </button>
                    <div className="flex items-center justify-center text-[10px] text-gray-600">●</div>
                    <button
                      onClick={() => handlePan('right')}
                      className="p-1.5 bg-obsidian-800 hover:bg-gold-500/20 text-gold-300 rounded text-center font-bold text-xs"
                    >
                      ▶
                    </button>
                    <div />
                    <button
                      onClick={() => handlePan('down')}
                      className="p-1.5 bg-obsidian-800 hover:bg-gold-500/20 text-gold-300 rounded text-center font-bold text-xs"
                    >
                      ▼
                    </button>
                    <div />
                  </div>
                </div>
              )}

              {/* Sliders Grid */}
              <div className="space-y-3 pt-1">
                {/* Brightness */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-400">☀️ Brillo</span>
                    <span className="font-mono text-gold-300 text-[11px]">{filters.brightness}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="200"
                    step="5"
                    value={filters.brightness}
                    onChange={(e) => setFilters({ ...filters, brightness: parseInt(e.target.value) })}
                    className="w-full h-1 bg-obsidian-750 rounded cursor-pointer accent-amber-400"
                  />
                </div>

                {/* Contrast */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-400">⚡ Contraste</span>
                    <span className="font-mono text-gold-300 text-[11px]">{filters.contrast}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="200"
                    step="5"
                    value={filters.contrast}
                    onChange={(e) => setFilters({ ...filters, contrast: parseInt(e.target.value) })}
                    className="w-full h-1 bg-obsidian-750 rounded cursor-pointer accent-amber-400"
                  />
                </div>

                {/* Saturation */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-400">🎨 Saturación</span>
                    <span className="font-mono text-gold-300 text-[11px]">{filters.saturation}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="200"
                    step="5"
                    value={filters.saturation}
                    onChange={(e) => setFilters({ ...filters, saturation: parseInt(e.target.value) })}
                    className="w-full h-1 bg-obsidian-750 rounded cursor-pointer accent-amber-400"
                  />
                </div>

                {/* Exposure */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-400">⏱️ Exposición</span>
                    <span className="font-mono text-gold-300 text-[11px]">{filters.exposureTime}%</span>
                  </div>
                  <input
                    type="range"
                    min="20"
                    max="200"
                    step="5"
                    value={filters.exposureTime}
                    onChange={(e) => setFilters({ ...filters, exposureTime: parseInt(e.target.value) })}
                    className="w-full h-1 bg-obsidian-750 rounded cursor-pointer accent-amber-400"
                  />
                </div>
              </div>

              <button
                onClick={handleResetFilters}
                className="w-full py-2 bg-obsidian-800 hover:bg-obsidian-750 text-gray-400 hover:text-white rounded-xl text-xs font-semibold transition-colors mt-2"
              >
                Restablecer a Valores Iniciales
              </button>
            </div>
          ) : (
            /* Presets Tab */
            <div className="space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gold-400 block">
                Filtros de Calibración
              </span>
              <div className="grid grid-cols-2 gap-2">
                {FILTER_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    onClick={() => setFilters(preset.filters)}
                    className={`p-3 rounded-xl text-left border transition-all ${
                      JSON.stringify(filters) === JSON.stringify(preset.filters)
                        ? 'bg-gold-500/15 border-gold-400 text-gold-200 shadow-gold-sm'
                        : 'bg-obsidian-850/80 border-white/[0.06] hover:border-gold-500/30 text-gray-300'
                    }`}
                  >
                    <div className="text-xl mb-1">{preset.icon}</div>
                    <p className="text-xs font-bold truncate">{preset.name}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <canvas ref={canvasRef} style={{ display: 'none' }} />
    </div>
  );
}
