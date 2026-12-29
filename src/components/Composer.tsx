'use client';

import {
  useEffect,
  useRef,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { ImagePlus, Send, Square, X } from 'lucide-react';
import type { ProcessedImage } from '@/lib/image';

interface ComposerProps {
  value: string;
  image: ProcessedImage | null;
  sending: boolean;
  onChange: (val: string) => void;
  onPickFile: (file: File) => void;
  onClearImage: () => void;
  onSubmit: () => void;
  onStop?: () => void;
}

const MAX_CHARS = 4000;

export default function Composer({
  value,
  image,
  sending,
  onChange,
  onPickFile,
  onClearImage,
  onSubmit,
  onStop,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [value]);

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData.items);
    const imgItem = items.find((item) => item.type.startsWith('image/'));
    if (!imgItem) return;
    const file = imgItem.getAsFile();
    if (file) {
      e.preventDefault();
      onPickFile(file);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!sending && (value.trim() || image)) onSubmit();
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!sending && (value.trim() || image)) onSubmit();
  };

  const canSend = !sending && (value.trim().length > 0 || image !== null);
  const showCounter = value.length > 3500;

  return (
    <div className="mx-auto w-full max-w-3xl px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-1.5 sm:px-4 sm:pb-4 sm:pt-2">
      {image && (
        <div className="mb-2 inline-flex items-start rounded-xl border border-white/[0.1] bg-[#141418] p-1.5 sm:mb-2.5">
          <div className="relative">
            <img
              src={image.dataUrl}
              alt="Preview unggahan"
              className="h-14 w-14 rounded-lg object-cover sm:h-16 sm:w-16"
            />
            <button
              type="button"
              onClick={onClearImage}
              aria-label="Hapus gambar"
              className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full border border-[#3a3a44] bg-[#0e0e11] text-[#c9d1d9] hover:border-[#ff3b3b] hover:text-[#ff3b3b]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onPickFile(file);
          e.target.value = '';
        }}
      />

      <form
        onSubmit={handleFormSubmit}
        className="relative flex items-end gap-1.5 rounded-2xl border border-white/[0.08] bg-[#131317]/95 p-1.5 shadow-lg backdrop-blur-md transition-colors focus-within:border-[#ff3b3b]/60 sm:gap-2 sm:p-2"
      >
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={sending}
          title="Unggah gambar (JPG/PNG/WebP)"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#8b949e] transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-40 sm:h-10 sm:w-10"
        >
          <ImagePlus className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
        </button>

        <textarea
          ref={textareaRef}
          rows={1}
          maxLength={MAX_CHARS}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
          placeholder="Ketik pesan lo..."
          className="max-h-40 min-h-[36px] w-full resize-none bg-transparent py-1.5 text-base leading-6 text-white placeholder-[#666672] focus:outline-none sm:min-h-[40px] sm:py-2 sm:text-[0.95rem]"
        />

        {sending ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="Hentikan jawaban"
            title="Hentikan jawaban"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-[#ff3b3b] sm:h-10 sm:w-10"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Kirim pesan"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#ff3b3b] text-white transition-colors hover:bg-[#e02e2e] disabled:cursor-not-allowed disabled:bg-[#23232a] disabled:text-[#666672] sm:h-10 sm:w-10"
          >
            <Send className="h-4 w-4" />
          </button>
        )}
      </form>

      <div
        className={`mt-1.5 flex items-center gap-2 px-1 text-[10px] text-[#6e7681] sm:mt-2 sm:justify-between ${
          showCounter ? 'justify-between text-left' : 'justify-center text-center sm:text-left'
        }`}
      >
        <span>RedzAI dapat membuat kesalahan. Cek ulang informasi penting.</span>
        {showCounter && (
          <span className={`shrink-0 whitespace-nowrap ${value.length >= MAX_CHARS ? 'text-[#ff5c5c]' : ''}`}>
            {value.length}/{MAX_CHARS}
          </span>
        )}
      </div>
    </div>
  );
}