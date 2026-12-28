'use client';

import {
  useEffect,
  useRef,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { ImagePlus, Loader2, Send, X } from 'lucide-react';
import type { ProcessedImage } from '@/lib/image';

interface ComposerProps {
  value: string;
  image: ProcessedImage | null;
  sending: boolean;
  onChange: (val: string) => void;
  onPickFile: (file: File) => void;
  onClearImage: () => void;
  onSubmit: () => void;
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

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-4 pt-2">
      {image && (
        <div className="mb-2.5 inline-flex items-start rounded-xl border border-[#2a2a31] bg-[#141418] p-1.5">
          <div className="relative">
            <img
              src={image.dataUrl}
              alt="Preview unggahan"
              className="h-16 w-16 rounded-lg object-cover"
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
        className="relative flex items-end gap-2 rounded-2xl border border-[#26262e] bg-[#131317] p-2 shadow-lg transition-colors focus-within:border-[#ff3b3b]/60"
      >
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={sending}
          title="Unggah gambar (JPG/PNG/WebP)"
          className="shrink-0 rounded-xl p-2.5 text-[#8b949e] transition-colors hover:bg-[#1e1e24] hover:text-white disabled:opacity-40"
        >
          <ImagePlus className="h-5 w-5" />
        </button>

        <textarea
          ref={textareaRef}
          rows={1}
          maxLength={MAX_CHARS}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
          placeholder="Ketik pesan lo, atau paste gambar (Ctrl+V)..."
          className="max-h-40 min-h-[42px] w-full resize-none bg-transparent py-2.5 text-[0.95rem] text-white placeholder-[#666672] focus:outline-none"
        />

        <button
          type="submit"
          disabled={!canSend}
          aria-label="Kirim pesan"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ff3b3b] text-white transition-colors hover:bg-[#e02e2e] disabled:cursor-not-allowed disabled:bg-[#23232a] disabled:text-[#666672]"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>

      <div className="mt-2 flex items-center justify-between px-1 text-[10px] text-[#6e7681]">
        <span>RedzAI dapat membuat kesalahan. Cek ulang informasi penting.</span>
        {value.length > 3500 && (
          <span className={value.length >= MAX_CHARS ? 'text-[#ff5c5c]' : ''}>
            {value.length}/{MAX_CHARS}
          </span>
        )}
      </div>
    </div>
  );
}