import { useEffect, useState } from 'react';
import type { InterviewState } from '../types/index';
import CameraPanel from './CameraPanel';
import PresetManager from './PresetManager';
import { UserIcon, BriefcaseIcon, BotIcon, SlidersIcon, CameraIcon } from './Icons';

const DEFAULT_CANDIDATE_PROFILE = `YEUDI MARTÍNEZ SÁNCHEZ
Computer Engineer
San Carlos, Alajuela, Ciudad Quesada, Costa Rica
+506 8702 5190 | yeudimartinez2025@gmail.com | https://yeoolabs.com/

EDUCATION
Instituto Tecnológico de Costa Rica (TEC)
Bachelor of Computer Engineering 2017 — 2025
ITCR & MYONGJI COLLEGE SOUTH KOREA (2025)
Certificate Medical image processing with deep learning (nov 2025)

EXPERIENCE & PROJECTS
Online Store Mundo Movil JR (Sep 2025 – Dec 2025)
Stack: React, SQL Server, Role: Full Stack Developer. Cloudflare Hosting.

Employee Management System CRM (Nov 2025 - Dec 2025)
Built scalable frontend with Angular, REST APIs, and structured state management.

Security AI Modules (Feb 2025 – July 2025)
Built real-time computer vision pipelines. Stack: Python, FaceNet, YOLOv8

Medical Patient & Clinical Records (Feb 2023 – Nov 2024)
Full-stack application using React and SQL Server with ML integration.

TECHNICAL SKILLS
Programming: Java, C#, Python, C++, JavaScript, TypeScript
Web: HTML5, CSS3, React, Next.js, TailwindCSS, Angular
Databases: SQL Server, PostgreSQL, Supabase
AI/ML: Deep Learning, FaceNet, YOLOv8, Computer Vision, PyTorch
Tools: Unity 3D, .NET, Firebase, Azure, Cloudflare, Blender, GitHub Copilot

LANGUAGES: Spanish – Native / English – Proficient`;

const DEFAULT_JOB_DESCRIPTION = `Computer Vision & Applied ML Engineer at First Factory

About the Role:
Own parts of an end-to-end pipeline from raw video through training, evaluation, and production inference. Train and iterate on computer vision models for objects, geometry, and human motion in healthcare workflows.

Key Responsibilities:
- Own end-to-end ML pipeline from data through inference
- Train and iterate on computer vision models
- Curate and annotate video data, define evaluation protocols
- Design and maintain structured representations of system observations
- Work with AWS SageMaker and Bedrock for training and hosting
- Partner with hardware, backend, and product teams
- Contribute to model governance for healthcare compliance

Requirements:
- 3+ years of hands-on computer vision and applied ML with Python
- PyTorch expertise for training and fine-tuning deep models
- Practical video ML experience (frame sampling, temporal aggregation)
- AWS experience including SageMaker and Bedrock
- Full ML lifecycle understanding: versioning, experiment tracking, evaluation
- LangChain and LangGraph expertise for building LLM applications
- Clear English communication with distributed teams

Nice to Have:
- JSON-centric ML interfaces design
- Time-series or event-sequence thinking
- Human action recognition and anomaly detection
- Healthcare/regulated environments experience (HIPAA)
- Annotation tooling knowledge (CVAT, Label Studio, Roboflow)`;

const DEFAULT_EXTRA_INSTRUCTIONS = `Use simple, professional English at a B1-B2 level, but include correct technical vocabulary when needed.

Main strengths to highlight:
- Applied computer vision in real-world environments.
- Python-based AI systems with real-time camera processing.
- Experience with YOLOv8, Faster R-CNN, ResNet, FaceNet, OpenCV, PyTorch, ONNX, PyQt, and vector databases like Weaviate.
- Experience building complete AI pipelines: data collection, dataset preparation, training, testing, evaluation, UI integration, and real-time inference.
- Security AI modules: person detection, facial recognition, anti-spoofing, and weapon detection.
- Practical work with IP/USB cameras, lighting variation, false positives, inference time, FPS, and resource optimization.
- Ability to transform raw detections into useful system states, alerts, events, or structured outputs.
- Full-stack background with React, Next.js, Angular, SQL Server, PostgreSQL, Supabase, APIs, and Cloudflare.
- Strong initiative, fast learning, problem solving, creativity, and ability to build real products independently.

When answering technical questions, use this structure:
1. Direct answer
2. Related real experience from Yeudi
3. Technical detail, trade-off, or design decision
4. Short closing connected to the role

Keep answers clear, practical, confident but humble, and focused on impact. Target 90-170 words depending on question complexity.`;

interface InterviewSetupProps {
  state: InterviewState;
  onStateChange: (state: Partial<InterviewState>) => void;
}

type SetupTab = 'profile' | 'model' | 'presets' | 'camera';

export default function InterviewSetup({
  state,
  onStateChange,
}: InterviewSetupProps) {
  const [activeTab, setActiveTab] = useState<SetupTab>('profile');

  useEffect(() => {
    if (!state.candidateProfile || state.candidateProfile.trim() === '') {
      onStateChange({ candidateProfile: DEFAULT_CANDIDATE_PROFILE });
    }
    if (!state.jobDescription || state.jobDescription.trim() === '') {
      onStateChange({ jobDescription: DEFAULT_JOB_DESCRIPTION });
    }
    if (!state.extraInstructions || state.extraInstructions.trim() === '') {
      onStateChange({ extraInstructions: DEFAULT_EXTRA_INSTRUCTIONS });
    }
  }, []);

  const models: Array<{
    id: 'gpt-4o' | 'gpt-4o-mini' | 'gpt-4-turbo';
    name: string;
    badge: string;
    desc: string;
    speed: string;
  }> = [
    {
      id: 'gpt-4o-mini',
      name: 'GPT-4o Mini',
      badge: 'Recomendado',
      desc: 'Máxima velocidad y excelente precisión para respuestas en vivo.',
      speed: 'Ultra Rápido',
    },
    {
      id: 'gpt-4o',
      name: 'GPT-4o Omnimodal',
      badge: 'Máximo Razonamiento',
      desc: 'Superior comprensión de diagramas técnicos, código y visión compleja.',
      speed: 'Balanceado',
    },
    {
      id: 'gpt-4-turbo',
      name: 'GPT-4 Turbo',
      badge: 'Legacy Pro',
      desc: 'Respuestas extensas y alta fidelidad en arquitectura de software.',
      speed: 'Rápido',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Setup Luxury Tabs Header */}
      <div className="flex border-b border-white/[0.08] p-1 bg-obsidian-900/80 rounded-xl">
        <button
          onClick={() => setActiveTab('profile')}
          className={`flex-1 py-2 px-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'profile'
              ? 'bg-gold-500/20 text-gold-200 border border-gold-500/40 shadow-sm'
              : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.02]'
          }`}
        >
          <UserIcon className="w-3.5 h-3.5" />
          <span>Perfil & Rol</span>
        </button>

        <button
          onClick={() => setActiveTab('model')}
          className={`flex-1 py-2 px-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'model'
              ? 'bg-gold-500/20 text-gold-200 border border-gold-500/40 shadow-sm'
              : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.02]'
          }`}
        >
          <BotIcon className="w-3.5 h-3.5" />
          <span>Modelo IA</span>
        </button>

        <button
          onClick={() => setActiveTab('presets')}
          className={`flex-1 py-2 px-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'presets'
              ? 'bg-gold-500/20 text-gold-200 border border-gold-500/40 shadow-sm'
              : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.02]'
          }`}
        >
          <SlidersIcon className="w-3.5 h-3.5" />
          <span>Presets</span>
        </button>

        <button
          onClick={() => setActiveTab('camera')}
          className={`flex-1 py-2 px-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'camera'
              ? 'bg-gold-500/20 text-gold-200 border border-gold-500/40 shadow-sm'
              : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.02]'
          }`}
        >
          <CameraIcon className="w-3.5 h-3.5" />
          <span>Cámara</span>
        </button>
      </div>

      {/* Tab 1: Profile & Job */}
      {activeTab === 'profile' && (
        <div className="space-y-4 animate-fadeIn">
          {/* Candidate Profile */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-gold-300 uppercase tracking-wider flex items-center gap-1.5">
                <UserIcon className="w-3.5 h-3.5 text-gold-400" />
                Perfil del Candidato (CV)
              </label>
              <span className="text-[10px] text-gray-500 font-mono">
                {state.candidateProfile.length} caracteres
              </span>
            </div>
            <textarea
              value={state.candidateProfile}
              onChange={(e) => onStateChange({ candidateProfile: e.target.value })}
              placeholder="Tu CV, logros, proyectos principales, stack tecnológico..."
              className="w-full h-32 px-3 py-2 bg-obsidian-900 border border-white/10 hover:border-gold-500/30 focus:border-gold-400 rounded-xl text-white placeholder-gray-500 text-xs focus:outline-none focus:ring-1 focus:ring-gold-500/30 transition-all resize-none leading-relaxed"
            />
          </div>

          {/* Job Description */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-gold-300 uppercase tracking-wider flex items-center gap-1.5">
                <BriefcaseIcon className="w-3.5 h-3.5 text-gold-400" />
                Descripción del Puesto
              </label>
              <span className="text-[10px] text-gray-500 font-mono">
                {state.jobDescription.length} caracteres
              </span>
            </div>
            <textarea
              value={state.jobDescription}
              onChange={(e) => onStateChange({ jobDescription: e.target.value })}
              placeholder="Requisitos de la vacante, responsabilidades, tecnologías esperadas..."
              className="w-full h-32 px-3 py-2 bg-obsidian-900 border border-white/10 hover:border-gold-500/30 focus:border-gold-400 rounded-xl text-white placeholder-gray-500 text-xs focus:outline-none focus:ring-1 focus:ring-gold-500/30 transition-all resize-none leading-relaxed"
            />
          </div>

          {/* Language Selector */}
          <div className="p-3 bg-obsidian-850/80 border border-white/[0.06] rounded-xl flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-gray-300">Idioma de Respuesta</span>
              <p className="text-[11px] text-gray-500">Idioma en que el copiloto generará las respuestas</p>
            </div>
            <div className="flex gap-1 bg-obsidian-900 p-1 rounded-lg border border-white/10">
              <button
                type="button"
                onClick={() => onStateChange({ language: 'en' })}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                  state.language === 'en'
                    ? 'bg-gold-500 text-obsidian-950 shadow-sm'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                🇺🇸 English
              </button>
              <button
                type="button"
                onClick={() => onStateChange({ language: 'es' })}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                  state.language === 'es'
                    ? 'bg-gold-500 text-obsidian-950 shadow-sm'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                🇪🇸 Español
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Model & IA Settings */}
      {activeTab === 'model' && (
        <div className="space-y-4 animate-fadeIn">
          {/* Model Cards Selection */}
          <div className="space-y-2">
            <label className="text-[11px] font-bold text-gold-300 uppercase tracking-wider block">
              Motor de Inteligencia Artificial
            </label>
            <div className="space-y-2">
              {models.map((m) => {
                const isSelected = (state.model || 'gpt-4o-mini') === m.id;
                return (
                  <div
                    key={m.id}
                    onClick={() => onStateChange({ model: m.id })}
                    className={`p-3 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-gold-500/10 border-gold-400 shadow-gold-sm'
                        : 'bg-obsidian-850/70 border-white/[0.06] hover:border-gold-500/30'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                          isSelected ? 'border-gold-400 bg-gold-500' : 'border-gray-600'
                        }`}>
                          {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-obsidian-950" />}
                        </span>
                        <span className="text-xs font-bold text-white">{m.name}</span>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-gold-500/15 text-gold-300 border border-gold-500/30">
                        {m.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-400 pl-5">{m.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Word Limit Slider */}
          <div className="p-3 bg-obsidian-850/80 border border-white/[0.06] rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-gold-300 uppercase tracking-wider">
                Límite de Palabras por Respuesta
              </label>
              <span className="font-mono text-xs font-bold text-gold-300 px-2 py-0.5 bg-obsidian-900 rounded border border-gold-500/20">
                {state.wordLimit} palabras
              </span>
            </div>
            <input
              type="range"
              min="60"
              max="400"
              step="10"
              value={state.wordLimit}
              onChange={(e) => onStateChange({ wordLimit: parseInt(e.target.value) })}
              className="w-full h-1.5 bg-obsidian-750 rounded-lg appearance-none cursor-pointer accent-amber-400"
            />
            <div className="flex justify-between text-[10px] text-gray-500">
              <span>Conciso (60)</span>
              <span>Recomendado (120-160)</span>
              <span>Extenso (400)</span>
            </div>
          </div>

          {/* Extra Instructions */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-gold-300 uppercase tracking-wider block">
              Instrucciones y Tono Estratégico
            </label>
            <textarea
              value={state.extraInstructions}
              onChange={(e) => onStateChange({ extraInstructions: e.target.value })}
              placeholder="Ejemplo: Tono seguro pero humilde, estructura STAR, enfocar en métricas..."
              className="w-full h-28 px-3 py-2 bg-obsidian-900 border border-white/10 hover:border-gold-500/30 focus:border-gold-400 rounded-xl text-white placeholder-gray-500 text-xs focus:outline-none focus:ring-1 focus:ring-gold-500/30 transition-all resize-none leading-relaxed"
            />
          </div>
        </div>
      )}

      {/* Tab 3: Presets */}
      {activeTab === 'presets' && (
        <div className="animate-fadeIn">
          <PresetManager state={state} onStateChange={onStateChange} />
        </div>
      )}

      {/* Tab 4: Camera */}
      {activeTab === 'camera' && (
        <div className="animate-fadeIn">
          <CameraPanel />
        </div>
      )}
    </div>
  );
}
