import { useState } from 'react';
import type { InterviewState, InterviewMessage, AttachedFile } from '../types/index';
import { generateInterviewAnswer } from '../services/openaiService';
import AudioControls from './AudioControls';
import FileUploadArea from './FileUploadArea';
import MessageRenderer from './MessageRenderer';
import { SparklesIcon, CopyIcon, CheckIcon, UserIcon, BotIcon, SettingsIcon, XIcon, RefreshCwIcon } from './Icons';

interface InterviewChatProps {
  state: InterviewState;
  messages: InterviewMessage[];
  onAddMessage: (message: InterviewMessage) => void;
  onToggleSetup: () => void;
  isSetupOpen: boolean;
}

const QUICK_PROMPTS = [
  {
    title: 'Presentación',
    prompt: 'Cuéntame de ti, tu trayectoria principal y tus mayores logros profesionales.',
  },
  {
    title: 'Reto Técnico',
    prompt: '¿Cuál ha sido tu mayor desafío técnico resolviendo problemas complejos y cómo lo solucionaste?',
  },
  {
    title: 'Alineación de Puesto',
    prompt: '¿Por qué consideras que tu perfil encaja perfectamente con las responsabilidades de este puesto?',
  },
  {
    title: 'Decisiones de Arquitectura',
    prompt: '¿Cómo evalúas y seleccionas las tecnologías adecuadas al diseñar una nueva solución escalable?',
  },
];

export default function InterviewChat({
  state,
  messages,
  onAddMessage,
  onToggleSetup,
  isSetupOpen,
}: InterviewChatProps) {
  const [manualQuestion, setManualQuestion] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transcriptToSend, setTranscriptToSend] = useState('');
  const [attachments, setAttachments] = useState<AttachedFile[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const lastAnswer = messages.filter((m) => m.type === 'answer').pop();

  const handleGenerateAnswer = async (
    question: string = '',
    mode: 'default' | 'shorter' | 'technical' | 'natural' = 'default'
  ) => {
    const questionToUse = question || manualQuestion || transcriptToSend;

    if (!questionToUse.trim()) {
      setError('Por favor escribe o graba una pregunta primero');
      return;
    }

    if (!state.candidateProfile || !state.jobDescription) {
      setError(
        'Por favor completa tanto el Perfil del Candidato como la Descripción del Puesto en Configuración'
      );
      return;
    }

    setIsGenerating(true);
    setError(null);

    try {
      // Add question message if not already there
      if (!manualQuestion && transcriptToSend) {
        const questionId = 'q-' + Date.now();
        onAddMessage({
          id: questionId,
          type: 'question',
          content: transcriptToSend,
          timestamp: new Date(),
        });
        setTranscriptToSend('');
      } else if (questionToUse && !question) {
        const questionId = 'q-' + Date.now();
        onAddMessage({
          id: questionId,
          type: 'question',
          content: questionToUse,
          timestamp: new Date(),
        });
      }

      const answer = await generateInterviewAnswer({
        candidateProfile: state.candidateProfile,
        jobDescription: state.jobDescription,
        extraInstructions: state.extraInstructions,
        language: state.language,
        wordLimit: state.wordLimit,
        model: state.model || 'gpt-4o-mini',
        question: questionToUse,
        mode,
        attachments: attachments.length > 0 ? attachments : undefined,
      });

      const answerId = 'a-' + Date.now();
      onAddMessage({
        id: answerId,
        type: 'answer',
        content: answer,
        timestamp: new Date(),
      });

      setManualQuestion('');
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Error desconocido';
      setError(errorMsg);
      console.error('Error generating answer:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  const copyAnswer = async (content: string, id: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleRegenerateMode = (mode: 'shorter' | 'technical' | 'natural') => {
    if (lastAnswer) {
      handleGenerateAnswer(lastAnswer.content, mode);
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-obsidian-mesh">
      {/* Chat Subheader / Session Bar */}
      <div className="px-4 py-2.5 bg-obsidian-900/70 border-b border-white/[0.06] backdrop-blur-md flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-gold-500/10 border border-gold-500/20 rounded-full text-gold-300">
            <span className="w-1.5 h-1.5 rounded-full bg-gold-400 animate-pulse" />
            <span className="font-semibold text-[11px] uppercase tracking-wider">
              {state.model || 'gpt-4o-mini'}
            </span>
          </div>
          <span className="text-gray-400 hidden sm:inline">•</span>
          <span className="text-gray-400 hidden sm:inline">
            Meta: {state.wordLimit} palabras
          </span>
          <span className="text-gray-400 hidden sm:inline">•</span>
          <span className="text-gray-400 hidden sm:inline uppercase">
            {state.language === 'es' ? '🇪🇸 Español' : '🇺🇸 Inglés'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {messages.length > 0 && (
            <span className="text-[11px] text-gray-500 font-mono">
              {messages.length} {messages.length === 1 ? 'mensaje' : 'mensajes'}
            </span>
          )}
          <button
            onClick={onToggleSetup}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
              isSetupOpen
                ? 'bg-gold-500 text-obsidian-950 shadow-gold-sm'
                : 'bg-obsidian-800 text-gold-300 hover:bg-gold-500/15 border border-gold-500/30'
            }`}
            title="Abrir o cerrar panel de configuración"
          >
            <SettingsIcon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Configuración</span>
          </button>
        </div>
      </div>

      {/* Messages Stream Area */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 space-y-4 scrollbar-thin">
        {messages.length === 0 ? (
          /* Empty State Hero Card */
          <div className="h-full flex flex-col items-center justify-center py-8 max-w-2xl mx-auto text-center px-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-gold-600 via-gold-400 to-amber-200 p-[1px] shadow-gold-md mb-4 animate-float">
              <div className="w-full h-full bg-obsidian-900 rounded-2xl flex items-center justify-center">
                <SparklesIcon className="w-7 h-7 text-gold-400" />
              </div>
            </div>

            <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest bg-gold-500/10 text-gold-300 border border-gold-500/25 mb-3">
              Copiloto de Entrevista Inteligente
            </span>

            <h2 className="text-xl sm:text-2xl font-bold text-gold-gradient tracking-tight mb-2">
              Practica o Asiste tu Entrevista en Tiempo Real
            </h2>

            <p className="text-gray-400 text-xs sm:text-sm max-w-lg mb-6 leading-relaxed">
              Genera respuestas calibradas con tu CV real, adaptadas a la vacante y con vocabulario técnico de alto impacto.
            </p>

            {/* Quick Prompts Starters */}
            <div className="w-full text-left">
              <p className="text-[11px] font-semibold text-gold-400 uppercase tracking-wider mb-2 text-center">
                Preguntas Rápidas de Práctica
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {QUICK_PROMPTS.map((qp, index) => (
                  <button
                    key={index}
                    onClick={() => {
                      setManualQuestion(qp.prompt);
                      handleGenerateAnswer(qp.prompt, 'default');
                    }}
                    className="p-3 rounded-xl bg-obsidian-850/70 border border-white/[0.06] hover:border-gold-500/40 hover:bg-obsidian-800 text-left transition-all group"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-gold-200 group-hover:text-gold-100">
                        {qp.title}
                      </span>
                      <span className="text-gold-400/60 group-hover:text-gold-300 text-xs transition-colors">
                        →
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-400 leading-snug line-clamp-2">
                      {qp.prompt}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div
              key={msg.id}
              className="flex gap-3 animate-fadeIn"
              style={{ animationDelay: `${idx * 40}ms` }}
            >
              {/* Message Avatar */}
              <div
                className={`flex-shrink-0 w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold shadow-md ${
                  msg.type === 'question'
                    ? 'bg-obsidian-800 border border-white/10 text-gray-300'
                    : 'bg-gold-500/15 border border-gold-400/40 text-gold-300 shadow-gold-sm'
                }`}
              >
                {msg.type === 'question' ? (
                  <UserIcon className="w-4 h-4 text-gray-300" />
                ) : (
                  <BotIcon className="w-4 h-4 text-gold-400" />
                )}
              </div>

              {/* Message Card */}
              <div className="flex-1 min-w-0 group">
                <div
                  className={`rounded-2xl px-4 py-3.5 transition-all duration-200 border ${
                    msg.type === 'question'
                      ? 'bg-obsidian-850/90 border-white/[0.08] hover:border-white/20'
                      : 'bg-obsidian-900/90 border-gold-500/25 hover:border-gold-500/40 shadow-obsidian-card'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5 pb-1 border-b border-white/[0.04]">
                    <span className="text-[11px] font-semibold tracking-wider uppercase text-gold-400/90">
                      {msg.type === 'question' ? 'Tú (Pregunta)' : 'Copiloto IA'}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-gray-500">
                        {new Date(msg.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {msg.type === 'answer' && (
                        <button
                          onClick={() => copyAnswer(msg.content, msg.id)}
                          className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded text-gray-400 hover:text-gold-200 hover:bg-gold-500/10 transition-colors"
                          title="Copiar respuesta al portapapeles"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <CheckIcon className="w-3 h-3 text-gold-400" />
                              <span className="text-gold-400 font-medium">Copiado</span>
                            </>
                          ) : (
                            <>
                              <CopyIcon className="w-3 h-3" />
                              <span>Copiar</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {msg.type === 'question' ? (
                    <p className="text-sm leading-relaxed text-gray-100 font-medium">
                      {msg.content}
                    </p>
                  ) : (
                    <MessageRenderer content={msg.content} />
                  )}
                </div>
              </div>
            </div>
          ))
        )}

        {/* Live Generating Animation Card */}
        {isGenerating && (
          <div className="flex gap-3 animate-fadeIn">
            <div className="flex-shrink-0 w-8 h-8 rounded-xl flex items-center justify-center bg-gold-500/20 border border-gold-400 text-gold-300 shadow-gold-sm">
              <BotIcon className="w-4 h-4 text-gold-400 animate-pulse" />
            </div>
            <div className="flex-1">
              <div className="rounded-2xl px-4 py-3 bg-obsidian-900 border border-gold-500/30 shadow-gold-sm">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1">
                    {[0, 1, 2].map((i) => (
                      <div
                        key={i}
                        className="w-1.5 h-1.5 bg-gold-400 rounded-full animate-bounce"
                        style={{ animationDelay: `${i * 0.15}s` }}
                      />
                    ))}
                  </div>
                  <span className="text-gold-300 text-xs font-semibold">
                    Analizando perfil y redactando respuesta óptima...
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Error Alert */}
      {error && (
        <div className="mx-4 sm:mx-6 mb-2 p-3 bg-red-950/70 border border-red-500/40 rounded-xl text-red-200 text-xs flex items-center justify-between animate-fadeIn">
          <div className="flex items-center gap-2">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
          <button
            onClick={() => setError(null)}
            className="text-red-300 hover:text-white p-1"
          >
            <XIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Bottom Input Workspace Deck */}
      <div className="border-t border-white/[0.08] bg-obsidian-900/90 backdrop-blur-xl px-3 sm:px-6 py-3 space-y-2">
        {/* Audio and File Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <AudioControls
            language={state.language}
            onTranscriptChange={(transcript) => {
              setTranscriptToSend(transcript);
            }}
            onTranscriptFinalized={() => {
              if (transcriptToSend.trim()) {
                setManualQuestion(transcriptToSend);
              }
            }}
          />

          <FileUploadArea
            attachments={attachments}
            onAddAttachment={(file) => setAttachments([...attachments, file])}
            onRemoveAttachment={(fileId) =>
              setAttachments(attachments.filter((a) => a.id !== fileId))
            }
          />
        </div>

        {/* Text Input + Actions */}
        <div className="relative">
          <textarea
            value={manualQuestion}
            onChange={(e) => setManualQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && e.ctrlKey) {
                handleGenerateAnswer(manualQuestion, 'default');
              }
            }}
            placeholder="Escribe o pega aquí la pregunta de la entrevista... (Ctrl + Enter para enviar)"
            className="w-full h-16 sm:h-20 px-3.5 py-2.5 bg-obsidian-800/80 border border-white/10 hover:border-gold-500/30 focus:border-gold-400 rounded-xl text-white placeholder-gray-500 text-xs sm:text-sm focus:outline-none focus:ring-1 focus:ring-gold-500/30 transition-all resize-none leading-relaxed"
          />

          <div className="flex items-center justify-between mt-1.5 gap-2">
            <span className="text-[10px] text-gray-500 hidden sm:inline">
              Presiona <kbd className="px-1 py-0.5 bg-obsidian-750 rounded border border-white/10 text-gray-400">Ctrl</kbd> + <kbd className="px-1 py-0.5 bg-obsidian-750 rounded border border-white/10 text-gray-400">Enter</kbd> para generar
            </span>

            <div className="flex items-center gap-2 ml-auto">
              {manualQuestion.trim() && (
                <button
                  onClick={() => setManualQuestion('')}
                  className="px-2.5 py-1.5 text-xs text-gray-400 hover:text-white bg-obsidian-800 hover:bg-obsidian-750 rounded-lg transition-colors"
                >
                  Limpiar
                </button>
              )}

              <button
                onClick={() => handleGenerateAnswer(manualQuestion, 'default')}
                disabled={isGenerating || !manualQuestion.trim()}
                className="btn-gold-primary px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isGenerating ? (
                  <>
                    <RefreshCwIcon className="w-3.5 h-3.5 animate-spin" />
                    <span>Generando...</span>
                  </>
                ) : (
                  <>
                    <SparklesIcon className="w-3.5 h-3.5" />
                    <span>Generar Respuesta</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Quick Answer Modulation Filters (When answer exists) */}
        {lastAnswer && !isGenerating && (
          <div className="flex items-center justify-between pt-1 border-t border-white/[0.04] text-xs">
            <span className="text-[11px] text-gray-400 hidden sm:inline">
              Ajustar última respuesta:
            </span>
            <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end">
              <button
                onClick={() => handleRegenerateMode('shorter')}
                disabled={isGenerating}
                className="px-2.5 py-1 bg-obsidian-800 hover:bg-gold-500/10 text-gray-300 hover:text-gold-200 border border-white/[0.08] hover:border-gold-500/30 rounded-lg text-[11px] font-semibold transition-all"
                title="Generar una versión más breve"
              >
                📉 Más Breve
              </button>
              <button
                onClick={() => handleRegenerateMode('technical')}
                disabled={isGenerating}
                className="px-2.5 py-1 bg-obsidian-800 hover:bg-gold-500/10 text-gray-300 hover:text-gold-200 border border-white/[0.08] hover:border-gold-500/30 rounded-lg text-[11px] font-semibold transition-all"
                title="Enfocar en detalles técnicos y arquitectura"
              >
                ⚙️ Más Técnico
              </button>
              <button
                onClick={() => handleRegenerateMode('natural')}
                disabled={isGenerating}
                className="px-2.5 py-1 bg-obsidian-800 hover:bg-gold-500/10 text-gray-300 hover:text-gold-200 border border-white/[0.08] hover:border-gold-500/30 rounded-lg text-[11px] font-semibold transition-all"
                title="Hacerla más conversacional y fluida"
              >
                💬 Más Conversacional
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
