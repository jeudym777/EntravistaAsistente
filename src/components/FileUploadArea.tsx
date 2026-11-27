import { useState, useRef } from 'react';
import type { AttachedFile } from '../types/index';
import { PaperclipIcon, XIcon, UploadIcon } from './Icons';

interface FileUploadAreaProps {
  attachments: AttachedFile[];
  onAddAttachment: (file: AttachedFile) => void;
  onRemoveAttachment: (fileId: string) => void;
}

export default function FileUploadArea({
  attachments,
  onAddAttachment,
  onRemoveAttachment,
}: FileUploadAreaProps) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB
  const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'];

  const processFile = (file: File) => {
    if (file.size > MAX_FILE_SIZE) {
      alert(`Archivo demasiado grande: ${file.name} (máximo 20MB)`);
      return;
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      alert(`Tipo de archivo no soportado: ${file.name}. Solo imágenes y PDF permitidos.`);
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const attachedFile: AttachedFile = {
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        name: file.name,
        type: file.type,
        size: file.size,
        dataUrl: file.type.startsWith('image/') ? (e.target?.result as string) : undefined,
        blob: file,
        addedAt: new Date(),
      };
      onAddAttachment(attachedFile);
    };

    if (file.type.startsWith('image/')) {
      reader.readAsDataURL(file);
    } else {
      const attachedFile: AttachedFile = {
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        name: file.name,
        type: file.type,
        size: file.size,
        blob: file,
        addedAt: new Date(),
      };
      onAddAttachment(attachedFile);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
      Array.from(files).forEach(processFile);
    }
    event.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files) {
      Array.from(files).forEach(processFile);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  return (
    <div className="space-y-1.5">
      {/* Upload Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative border border-dashed rounded-xl px-3 py-2 transition-all duration-200 cursor-pointer flex items-center justify-between group ${
          isDragging
            ? 'border-gold-400 bg-gold-500/10 shadow-gold-sm'
            : 'border-white/10 bg-obsidian-850/60 hover:border-gold-500/40 hover:bg-obsidian-850'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,.pdf"
          onChange={handleFileSelect}
          className="hidden"
        />
        
        <div className="flex items-center gap-2">
          <div className={`w-6 h-6 rounded-lg flex items-center justify-center transition-colors ${
            isDragging ? 'bg-gold-500 text-obsidian-950' : 'bg-gold-500/10 text-gold-400 group-hover:bg-gold-500/20'
          }`}>
            {isDragging ? <UploadIcon className="w-3.5 h-3.5" /> : <PaperclipIcon className="w-3.5 h-3.5" />}
          </div>
          <div className="text-left">
            <span className="text-xs text-gray-300 font-medium group-hover:text-gold-200 transition-colors">
              {isDragging ? 'Suelta los archivos aquí' : 'Adjuntar CV, captura técnica o problema'}
            </span>
            <span className="hidden sm:inline text-[10px] text-gray-500 ml-1.5 font-normal">
              (Imágenes, PDF hasta 20MB)
            </span>
          </div>
        </div>

        {attachments.length > 0 && (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gold-500/15 text-gold-300 border border-gold-500/30">
            {attachments.length} {attachments.length === 1 ? 'adjunto' : 'adjuntos'}
          </span>
        )}
      </div>

      {/* Attached Files List */}
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pt-1">
          {attachments.map((file) => (
            <div
              key={file.id}
              className="flex items-center gap-1.5 px-2 py-1 bg-obsidian-800/90 border border-gold-500/20 hover:border-gold-500/40 rounded-lg text-xs group transition-all"
            >
              {file.dataUrl ? (
                <div className="w-4 h-4 rounded overflow-hidden flex-shrink-0 border border-gold-500/30">
                  <img src={file.dataUrl} alt={file.name} className="w-full h-full object-cover" />
                </div>
              ) : (
                <span className="text-[11px] text-gold-400">📄</span>
              )}

              <span className="text-gray-200 truncate max-w-[120px] text-[11px] font-medium" title={file.name}>
                {file.name}
              </span>
              <span className="text-[10px] text-gray-500">
                ({formatFileSize(file.size)})
              </span>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemoveAttachment(file.id);
                }}
                className="text-gray-500 hover:text-red-400 p-0.5 transition-colors ml-0.5"
                title="Eliminar archivo"
              >
                <XIcon className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
