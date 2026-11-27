import { useEffect } from 'react';
import { useMediaRecorder } from '../hooks/useMediaRecorder';
import { MicIcon, SquareIcon, XIcon } from './Icons';

interface AudioControlsProps {
  language: string;
  onTranscriptChange: (transcript: string) => void;
  onTranscriptFinalized?: () => void;
}

export default function AudioControls({
  language,
  onTranscriptChange,
  onTranscriptFinalized,
}: AudioControlsProps) {
  const {
    isRecording,
    isTranscribing,
    isSupported,
    error,
    startRecording,
    stopRecording,
    resetTranscript,
    transcript,
    recordingTime = 0,
  } = useMediaRecorder(language);

  if (transcript) {
    onTranscriptChange(transcript);
  }

  useEffect(() => {
    // When transcription finishes AND we have a transcript, trigger finalization
    if (!isRecording && !isTranscribing && transcript && transcript.trim()) {
      const timeout = setTimeout(() => {
        onTranscriptFinalized?.();
        resetTranscript();
      }, 350);
      
      return () => clearTimeout(timeout);
    }
  }, [isRecording, isTranscribing, transcript, onTranscriptFinalized, resetTranscript]);

  if (!isSupported) {
    return (
      <div className="p-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-300 text-xs font-medium flex items-center gap-2">
        <span>⚠️</span>
        <span>Grabación de audio no soportada en este navegador. Utiliza entrada manual de texto.</span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* Permission/Error Display */}
      {error && (
        <div className="p-3 bg-red-950/60 border border-red-500/30 rounded-xl flex items-start gap-2.5 text-xs text-red-200">
          <span className="text-base text-red-400">🔒</span>
          <div>
            <p className="font-semibold text-red-300">Permiso de Micrófono Necesario</p>
            <p className="text-red-300/70 mt-0.5">
              Haz clic en el candado junto a la URL y permite el acceso al micrófono.
            </p>
          </div>
        </div>
      )}

      {/* Recording Status / Active Waveform */}
      {isRecording && (
        <div className="flex items-center justify-between px-3 py-2 bg-gradient-to-r from-red-950/40 via-amber-950/30 to-obsidian-900 border border-red-500/30 rounded-xl text-xs animate-fadeIn shadow-gold-sm">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
            </span>
            <span className="text-red-300 font-semibold uppercase tracking-wider text-[11px]">
              Grabando Audio
            </span>
          </div>
          
          {/* Audio Wave Visualizer Simulation */}
          <div className="flex items-center gap-0.5 h-4">
            {[40, 80, 55, 95, 70, 100, 60, 85, 45, 90].map((h, i) => (
              <div
                key={i}
                className="w-0.5 bg-gradient-to-t from-amber-500 to-red-400 rounded-full animate-pulse"
                style={{
                  height: `${h}%`,
                  animationDuration: `${0.4 + (i % 3) * 0.2}s`,
                  animationDelay: `${i * 0.05}s`
                }}
              />
            ))}
          </div>

          <span className="font-mono text-amber-300 font-bold bg-black/40 px-2 py-0.5 rounded border border-amber-500/20">
            {recordingTime}s / 120s
          </span>
        </div>
      )}

      {/* Transcribing Status */}
      {isTranscribing && (
        <div className="flex items-center justify-between px-3 py-2 bg-obsidian-850 border border-amber-500/30 rounded-xl text-xs animate-fadeIn">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
            <span className="text-gold-subtle font-medium">Transcribiendo voz con IA...</span>
          </div>
          <span className="text-[10px] text-gray-400 tracking-wider font-mono">WHISPER STT</span>
        </div>
      )}

      {/* Transcript Preview */}
      {transcript && !isRecording && !isTranscribing && (
        <div className="p-2.5 bg-obsidian-850/90 border border-gold-500/30 rounded-xl text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-gold-400 font-semibold tracking-wide flex items-center gap-1.5 text-[11px]">
              <span className="w-1.5 h-1.5 rounded-full bg-gold-400"></span>
              Transcripción Lista
            </span>
            <button
              onClick={resetTranscript}
              className="text-gray-400 hover:text-red-400 transition-colors p-0.5"
              title="Borrar transcripción"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-gray-200 leading-relaxed italic line-clamp-2 pl-3 border-l border-gold-500/40">
            "{transcript}"
          </p>
        </div>
      )}

      {/* Controls */}
      <div className="flex items-center gap-1.5">
        {!isRecording && !isTranscribing ? (
          <button
            onClick={startRecording}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-gradient-to-r from-obsidian-800 to-obsidian-850 hover:from-amber-950/30 hover:to-obsidian-800 border border-amber-500/30 hover:border-amber-400/60 text-gold-300 rounded-xl text-xs font-semibold transition-all duration-200 shadow-sm hover:shadow-gold-sm group"
          >
            <span className="w-6 h-6 rounded-lg bg-amber-500/10 group-hover:bg-amber-500/20 flex items-center justify-center transition-colors">
              <MicIcon className="w-3.5 h-3.5 text-gold-400" />
            </span>
            <span className="text-gold-subtle font-medium">
              Grabar Pregunta de Entrevista
            </span>
          </button>
        ) : (
          <button
            onClick={stopRecording}
            disabled={isTranscribing}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 disabled:from-obsidian-800 disabled:to-obsidian-850 text-white rounded-xl text-xs font-semibold transition-all duration-200 shadow-lg shadow-red-500/25 disabled:shadow-none disabled:opacity-50"
          >
            <SquareIcon className="w-3.5 h-3.5" />
            <span>Detener y Procesar Respuesta</span>
          </button>
        )}
      </div>
    </div>
  );
}
