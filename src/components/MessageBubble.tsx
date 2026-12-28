'use client';

import { useState } from 'react';
import { Check, Copy, Pencil, RotateCcw, X } from 'lucide-react';
import MarkdownRenderer from './MarkdownRenderer';
import type { ChatMessage } from '@/types/chat';

interface MessageBubbleProps {
  message: ChatMessage;
  canRegenerate: boolean;
  disabled: boolean;
  onEditResend: (newText: string) => void;
  onRegenerate: () => void;
}

export default function MessageBubble({
  message,
  canRegenerate,
  disabled,
  onEditResend,
  onRegenerate,
}: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.text);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  if (message.role === 'user') {
    return (
      <div className="group flex w-full flex-col items-end gap-1.5">
        <div className="max-w-[85%] rounded-2xl rounded-tr-sm border border-[#ff3b3b]/25 bg-[#18181d] px-4 py-3 text-[0.95rem] leading-relaxed text-white sm:max-w-[75%]">
          {message.previewImage && (
            <img
              src={message.previewImage}
              alt="Gambar unggahan"
              className="mb-2.5 max-h-60 max-w-full rounded-xl border border-[#2c2c34] object-cover"
            />
          )}

          {editing ? (
            <div className="w-full min-w-[220px] space-y-2 sm:min-w-[320px]">
              <textarea
                autoFocus
                rows={3}
                maxLength={4000}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="w-full resize-none rounded-xl border border-[#32323a] bg-[#0d0d10] p-2.5 text-sm text-white focus:border-[#ff3b3b]/60 focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setDraft(message.text);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#2e2e36] px-2.5 py-1 text-xs text-[#c9d1d9] hover:bg-[#222229]"
                >
                  <X className="h-3 w-3" /> Batal
                </button>
                <button
                  type="button"
                  disabled={!draft.trim() || disabled}
                  onClick={() => {
                    setEditing(false);
                    onEditResend(draft.trim());
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#ff3b3b] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#e02e2e] disabled:opacity-50"
                >
                  <Check className="h-3 w-3" /> Kirim ulang
                </button>
              </div>
            </div>
          ) : (
            <p className="whitespace-pre-wrap break-words">{message.text}</p>
          )}
        </div>

        {!editing && (
          <div className="flex items-center gap-1 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100">
            <button
              type="button"
              onClick={handleCopy}
              title="Salin pesan"
              className="rounded-lg p-1.5 text-[#6e7681] transition-colors hover:bg-[#18181d] hover:text-white"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#ff3b3b]" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setDraft(message.text);
                setEditing(true);
              }}
              title="Edit & kirim ulang"
              className="rounded-lg p-1.5 text-[#6e7681] transition-colors hover:bg-[#18181d] hover:text-white disabled:opacity-40"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="group flex w-full items-start gap-3">
      <img
        src="/RedzAI.png"
        alt="RedzAI"
        className="mt-0.5 h-8 w-8 shrink-0 rounded-full border border-[#ff3b3b]/35 object-cover"
      />
      <div className="min-w-0 flex-1 space-y-1.5">
        <MarkdownRenderer content={message.text} />

        <div className="flex items-center gap-1 pt-0.5 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-[#8b949e] transition-colors hover:bg-[#18181d] hover:text-white"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#ff3b3b]" /> Disalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> Salin
              </>
            )}
          </button>
          {canRegenerate && (
            <button
              type="button"
              disabled={disabled}
              onClick={onRegenerate}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-[#8b949e] transition-colors hover:bg-[#18181d] hover:text-white disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Ulangi
            </button>
          )}
        </div>
      </div>
    </div>
  );
}