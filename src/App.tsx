import { useState } from 'react';
import type { InterviewState, InterviewMessage } from './types/index';
import InterviewSetup from './components/InterviewSetup';
import InterviewChat from './components/InterviewChat';
import CameraCapturePage from './components/CameraCapturePage';
import { LogoIcon, CameraIcon, MicIcon, SettingsIcon, XIcon } from './components/Icons';

type PageView = 'interview' | 'camera';

function App() {
  const [currentPage, setCurrentPage] = useState<PageView>('interview');
  const [state, setState] = useState<InterviewState>({
    candidateProfile: '',
    jobDescription: '',
    extraInstructions: '',
    language: 'en',
    wordLimit: 120,
    model: 'gpt-4o-mini',
  });

  const [messages, setMessages] = useState<InterviewMessage[]>([]);
  const [showSetup, setShowSetup] = useState(false);

  const handleStateChange = (newState: Partial<InterviewState>) => {
    setState((prev) => ({ ...prev, ...newState }));
  };

  const handleAddMessage = (message: InterviewMessage) => {
    setMessages((prev) => [...prev, message]);
  };

  const hasConfig = Boolean(state.candidateProfile.trim() && state.jobDescription.trim());

  return (
    <div className="flex flex-col h-screen w-screen bg-obsidian-950 text-gray-100 overflow-hidden font-sans">
      {/* Universal Luxury Top Navigation Bar */}
      <header className="h-14 flex-shrink-0 bg-obsidian-900/90 border-b border-white/[0.08] px-3 sm:px-6 flex items-center justify-between backdrop-blur-xl z-30">
        {/* Brand & Logo */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => setCurrentPage('interview')}>
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-gold-600 via-gold-400 to-amber-200 p-[1px] shadow-gold-sm flex-shrink-0">
              <div className="w-full h-full bg-obsidian-950 rounded-xl flex items-center justify-center">
                <LogoIcon className="w-4 h-4 text-gold-400" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display font-bold text-sm tracking-tight text-gold-gradient">
                  AURUM
                </span>
                <span className="text-[9px] px-1.5 py-0.2 rounded font-mono font-semibold bg-gold-500/15 text-gold-300 border border-gold-500/30 uppercase tracking-widest hidden sm:inline">
                  PRO COPILOT
                </span>
              </div>
              <p className="text-[10px] text-gray-400 hidden sm:block tracking-wide">
                AI Interview Assistant
              </p>
            </div>
          </div>
        </div>

        {/* Center View Selector Tabs */}
        <div className="flex items-center bg-obsidian-950/80 p-1 rounded-xl border border-white/[0.06] shadow-inner">
          <button
            onClick={() => setCurrentPage('interview')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
              currentPage === 'interview'
                ? 'bg-gold-500 text-obsidian-950 shadow-gold-sm font-bold'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <MicIcon className="w-3.5 h-3.5" />
            <span>Entrevista</span>
          </button>

          <button
            onClick={() => setCurrentPage('camera')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
              currentPage === 'camera'
                ? 'bg-gold-500 text-obsidian-950 shadow-gold-sm font-bold'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <CameraIcon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Cámara HD</span>
            <span className="sm:hidden">Cámara</span>
          </button>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          {/* Language Toggle Pill */}
          <button
            onClick={() => handleStateChange({ language: state.language === 'en' ? 'es' : 'en' })}
            className="px-2.5 py-1 bg-obsidian-850 hover:bg-obsidian-800 border border-white/10 hover:border-gold-500/30 rounded-lg text-[11px] font-semibold text-gray-300 transition-colors"
            title="Cambiar idioma del copiloto"
          >
            {state.language === 'en' ? '🇺🇸 EN' : '🇪🇸 ES'}
          </button>

          {/* Setup Panel Toggle */}
          <button
            onClick={() => setShowSetup(!showSetup)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
              showSetup
                ? 'bg-gold-500 text-obsidian-950 shadow-gold-sm font-bold'
                : 'bg-obsidian-850 hover:bg-gold-500/10 text-gold-300 border border-gold-500/30 hover:border-gold-500/50'
            }`}
            title="Configuración de CV, vacante y modelo"
          >
            <SettingsIcon className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Configuración</span>
            {hasConfig && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" title="Perfil y vacante configurados" />
            )}
          </button>
        </div>
      </header>

      {/* Main Workspace Body */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Active Page View */}
        {currentPage === 'camera' ? (
          <div className="flex-1 w-full h-full relative animate-fadeIn">
            <CameraCapturePage />
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-w-0 h-full animate-fadeIn">
            <InterviewChat
              state={state}
              messages={messages}
              onAddMessage={handleAddMessage}
              onToggleSetup={() => setShowSetup(!showSetup)}
              isSetupOpen={showSetup}
            />
          </div>
        )}

        {/* Setup Drawer / Collapsible Sidebar */}
        {showSetup && (
          <>
            {/* Backdrop for mobile */}
            <div
              className="fixed lg:hidden inset-0 bg-black/70 backdrop-blur-sm z-40 transition-opacity"
              onClick={() => setShowSetup(false)}
            />

            {/* Sidebar Container */}
            <aside className="fixed lg:relative right-0 top-0 lg:top-auto h-full w-full sm:w-[420px] lg:w-96 bg-obsidian-900 border-l border-white/[0.08] z-50 flex flex-col shadow-2xl transition-all duration-300 ease-in-out">
              {/* Sidebar Header */}
              <div className="p-4 border-b border-white/[0.08] flex items-center justify-between bg-obsidian-950/60 backdrop-blur-md">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-gold-500/15 border border-gold-500/30 flex items-center justify-center">
                    <SettingsIcon className="w-3.5 h-3.5 text-gold-400" />
                  </div>
                  <div>
                    <h2 className="text-xs font-bold text-gold-gradient uppercase tracking-wider">
                      Panel de Configuración
                    </h2>
                    <p className="text-[10px] text-gray-500">
                      Personaliza tu perfil y el comportamiento de la IA
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setShowSetup(false)}
                  className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-obsidian-800 transition-colors"
                  title="Cerrar panel"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>

              {/* Sidebar Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 scrollbar-thin">
                <InterviewSetup state={state} onStateChange={handleStateChange} />
              </div>
            </aside>
          </>
        )}
      </div>
    </div>
  );
}

export default App;
