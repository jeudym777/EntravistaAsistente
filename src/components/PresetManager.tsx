import { useState, useEffect } from 'react';
import type { InterviewState } from '../types/index';
import { DownloadIcon, UploadIcon, XIcon, CheckIcon, TrashIcon } from './Icons';

interface Preset extends InterviewState {
  presetName: string;
}

interface PresetManagerProps {
  state: InterviewState;
  onStateChange: (state: Partial<InterviewState>) => void;
}

const PRESETS_STORAGE_KEY = 'interview_presets';

export default function PresetManager({
  state,
  onStateChange,
}: PresetManagerProps) {
  const [presets, setPresets] = useState<Preset[]>([]);
  const [presetName, setPresetName] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingPresetName, setEditingPresetName] = useState<string | null>(null);

  // Load presets from localStorage
  useEffect(() => {
    const stored = localStorage.getItem(PRESETS_STORAGE_KEY);
    if (stored) {
      try {
        setPresets(JSON.parse(stored));
      } catch (e) {
        console.error('Failed to parse presets:', e);
      }
    }
  }, []);

  // Save presets to localStorage
  const savePresetsToStorage = (newPresets: Preset[]) => {
    localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(newPresets));
    setPresets(newPresets);
  };

  // Create new preset from current state
  const handleSavePreset = () => {
    if (!presetName.trim()) {
      alert('Ingresa un nombre para el preset');
      return;
    }

    const newPreset: Preset = {
      presetName: presetName.trim(),
      candidateProfile: state.candidateProfile || '',
      jobDescription: state.jobDescription || '',
      extraInstructions: state.extraInstructions || '',
      language: state.language || 'en',
      wordLimit: state.wordLimit || 120,
      model: state.model || 'gpt-4o-mini',
    };

    const updated = presets.filter((p) => p.presetName !== presetName.trim());
    updated.push(newPreset);
    savePresetsToStorage(updated);

    setPresetName('');
    setShowForm(false);
  };

  // Load preset and mark as editing
  const handleLoadPreset = (preset: Preset) => {
    onStateChange({
      candidateProfile: preset.candidateProfile,
      jobDescription: preset.jobDescription,
      extraInstructions: preset.extraInstructions,
      language: preset.language,
      wordLimit: preset.wordLimit,
      model: preset.model || 'gpt-4o-mini',
    });
    setEditingPresetName(preset.presetName);
  };

  // Update current editing preset
  const handleUpdatePreset = () => {
    if (!editingPresetName) return;

    const updatedPreset: Preset = {
      presetName: editingPresetName,
      candidateProfile: state.candidateProfile || '',
      jobDescription: state.jobDescription || '',
      extraInstructions: state.extraInstructions || '',
      language: state.language || 'en',
      wordLimit: state.wordLimit || 120,
      model: state.model || 'gpt-4o-mini',
    };

    const updated = presets.map((p) =>
      p.presetName === editingPresetName ? updatedPreset : p
    );
    savePresetsToStorage(updated);
    setEditingPresetName(null);
  };

  // Delete preset
  const handleDeletePreset = (name: string) => {
    if (confirm(`¿Eliminar preset "${name}"?`)) {
      const updated = presets.filter((p) => p.presetName !== name);
      savePresetsToStorage(updated);
      if (editingPresetName === name) {
        setEditingPresetName(null);
      }
    }
  };

  // Export presets to CSV
  const handleExportCSV = () => {
    if (presets.length === 0) {
      alert('No hay presets para exportar');
      return;
    }

    const headers = [
      'Preset Name',
      'Language',
      'Word Limit',
      'Model',
      'Candidate Profile',
      'Job Description',
      'Extra Instructions',
    ];

    const rows = presets.map((p) => [
      `"${p.presetName.replace(/"/g, '""')}"`,
      `"${p.language}"`,
      `"${p.wordLimit}"`,
      `"${p.model || 'gpt-4o-mini'}"`,
      `"${(p.candidateProfile || '').replace(/"/g, '""')}"`,
      `"${(p.jobDescription || '').replace(/"/g, '""')}"`,
      `"${(p.extraInstructions || '').replace(/"/g, '""')}"`,
    ]);

    const csv = [headers.map((h) => `"${h}"`).join(','), ...rows.map((r) => r.join(','))].join(
      '\n'
    );

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);

    link.setAttribute('href', url);
    link.setAttribute('download', `aurum-presets-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Import presets from CSV
  const handleImportCSV = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const csv = e.target?.result as string;
        const importedPresets = parseCSV(csv);

        if (importedPresets.length === 0) {
          alert('No se encontraron presets válidos en el archivo CSV');
          return;
        }

        const merged = presets.filter(
          (p) => !importedPresets.some((ip) => ip.presetName === p.presetName)
        );
        savePresetsToStorage([...merged, ...importedPresets]);
        alert(`✅ Se importaron ${importedPresets.length} preset(s)`);
      } catch (error) {
        alert(`❌ Error al importar CSV: ${error}`);
      }
    };

    reader.readAsText(file);
    event.target.value = '';
  };

  return (
    <div className="space-y-3">
      {/* Header with Export/Import */}
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-gold-400">
            Perfiles & Presets Guardados
          </span>
          <p className="text-[11px] text-gray-500">Alterna rápidamente entre roles o empresas</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={handleExportCSV}
            disabled={presets.length === 0}
            className="p-1.5 rounded-lg text-gold-400 hover:text-gold-200 bg-gold-500/10 hover:bg-gold-500/20 border border-gold-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            title="Exportar presets a CSV"
          >
            <DownloadIcon className="w-3.5 h-3.5" />
          </button>
          <label className="cursor-pointer">
            <input
              type="file"
              accept=".csv"
              onChange={handleImportCSV}
              className="hidden"
            />
            <span className="p-1.5 rounded-lg text-gold-400 hover:text-gold-200 bg-gold-500/10 hover:bg-gold-500/20 border border-gold-500/20 transition-all inline-flex items-center" title="Importar presets desde CSV">
              <UploadIcon className="w-3.5 h-3.5" />
            </span>
          </label>
        </div>
      </div>

      {/* Editing State Banner */}
      {editingPresetName ? (
        <div className="p-3 bg-obsidian-850 border border-gold-500/30 rounded-xl space-y-2 animate-fadeIn shadow-gold-sm">
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-400">Modificando preset:</span>
            <span className="text-gold-300 font-bold">{editingPresetName}</span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleUpdatePreset}
              className="flex-1 py-1.5 px-3 bg-gradient-to-r from-gold-500 to-amber-600 hover:from-gold-400 hover:to-amber-500 text-obsidian-950 font-semibold text-xs rounded-lg transition-all shadow-sm"
            >
              Guardar Cambios
            </button>
            <button
              onClick={() => setEditingPresetName(null)}
              className="px-2.5 py-1.5 bg-obsidian-800 hover:bg-obsidian-750 text-gray-400 hover:text-white rounded-lg text-xs transition-colors"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : showForm ? (
        <div className="p-2.5 bg-obsidian-850 border border-gold-500/30 rounded-xl space-y-2 animate-fadeIn">
          <label className="block text-[11px] font-semibold text-gold-300">
            Nombre del nuevo Preset:
          </label>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Ej: Senior ML Engineer First Factory..."
              className="flex-1 px-3 py-1.5 bg-obsidian-900 border border-gold-500/30 rounded-lg text-xs text-white placeholder-gray-500 focus:outline-none focus:border-gold-400"
              onKeyDown={(e) => e.key === 'Enter' && handleSavePreset()}
              autoFocus
            />
            <button
              onClick={handleSavePreset}
              className="px-3 py-1.5 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-bold rounded-lg text-xs transition-colors flex items-center gap-1"
            >
              <CheckIcon className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setShowForm(false);
                setPresetName('');
              }}
              className="px-2.5 py-1.5 bg-obsidian-800 hover:bg-obsidian-750 text-gray-400 rounded-lg text-xs"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setShowForm(true)}
          className="w-full py-2 px-3 bg-gold-500/10 hover:bg-gold-500/15 border border-gold-500/30 hover:border-gold-400/50 text-gold-300 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-2 group"
        >
          <span className="text-gold-400 font-bold">+</span>
          <span>Guardar Configuración Actual como Preset</span>
        </button>
      )}

      {/* Preset List */}
      {presets.length > 0 ? (
        <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
          {presets.map((preset) => {
            const isCurrent = editingPresetName === preset.presetName;
            return (
              <div
                key={preset.presetName}
                className={`flex items-center justify-between p-2 rounded-xl text-xs transition-all group border ${
                  isCurrent
                    ? 'bg-gold-500/15 border-gold-400 text-gold-200 shadow-gold-sm'
                    : 'bg-obsidian-850/80 border-white/[0.06] hover:border-gold-500/30 text-gray-300 hover:bg-obsidian-800'
                }`}
              >
                <button
                  onClick={() => handleLoadPreset(preset)}
                  className="flex-1 text-left min-w-0 pr-2"
                >
                  <p className="font-semibold truncate text-xs text-gold-200 group-hover:text-gold-100">
                    {preset.presetName}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5 text-[10px] text-gray-400">
                    <span className="uppercase">{preset.language}</span>
                    <span>•</span>
                    <span>{preset.wordLimit} palabras</span>
                    <span>•</span>
                    <span className="font-mono text-gold-400/80">{preset.model || 'gpt-4o-mini'}</span>
                  </div>
                </button>

                <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => handleDeletePreset(preset.presetName)}
                    className="p-1 text-gray-500 hover:text-red-400 rounded hover:bg-red-500/10 transition-colors"
                    title="Eliminar preset"
                  >
                    <TrashIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-3 px-2 border border-dashed border-white/10 rounded-xl bg-obsidian-900/40">
          <p className="text-[11px] text-gray-500">No hay presets guardados aún.</p>
          <p className="text-[10px] text-gray-600 mt-0.5">Guarda tu CV y puesto para alternar con 1 clic.</p>
        </div>
      )}
    </div>
  );
}

// Robust CSV parser that handles multiline fields and quoted values
function parseCSV(csvText: string): Preset[] {
  const lines = csvText.split('\n');
  if (lines.length < 2) return [];

  const dataLines = lines.slice(1);
  const presets: Preset[] = [];
  let i = 0;

  while (i < dataLines.length) {
    const row = parseCSVRow(dataLines, i);
    if (row.values && row.values.length >= 7) {
      const language = (row.values[1] || 'en').toLowerCase() === 'es' ? 'es' : 'en';
      const model = ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo'].includes(row.values[3]?.trim() || '')
        ? (row.values[3]?.trim() as 'gpt-4o' | 'gpt-4o-mini' | 'gpt-4-turbo')
        : 'gpt-4o-mini';
      
      const preset: Preset = {
        presetName: row.values[0]?.trim() || 'Unnamed',
        language,
        wordLimit: parseInt(row.values[2] || '120', 10) || 120,
        model,
        candidateProfile: row.values[4]?.trim() || '',
        jobDescription: row.values[5]?.trim() || '',
        extraInstructions: row.values[6]?.trim() || '',
      };
      
      if (preset.presetName && preset.presetName !== 'Unnamed') {
        presets.push(preset);
      }
    }
    i = row.nextLine;
  }

  return presets;
}

function parseCSVRow(
  lines: string[],
  startLine: number
): { values: string[]; nextLine: number } {
  let row = '';
  let line = startLine;
  let inQuotes = false;

  while (line < lines.length) {
    const currentLine = lines[line];
    if (!currentLine) {
      line++;
      continue;
    }

    row += (row ? '\n' : '') + currentLine;

    for (let i = 0; i < currentLine.length; i++) {
      if (currentLine[i] === '"' && (i === 0 || currentLine[i - 1] !== '\\')) {
        if (inQuotes && currentLine[i + 1] === '"') {
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      }
    }

    line++;
    if (!inQuotes) break;
  }

  const values = parseCSVLine(row);
  return { values, nextLine: line };
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(stripQuotes(current.trim()));
      current = '';
    } else {
      current += char;
    }
  }

  result.push(stripQuotes(current.trim()));
  return result;
}

function stripQuotes(str: string): string {
  if (str.startsWith('"') && str.endsWith('"')) {
    return str.slice(1, -1).replace(/""/g, '"');
  }
  return str;
}
