'use client';

import { useMemo, useState } from 'react';
import {
  Check,
  LogOut,
  MessageSquare,
  PanelLeftClose,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { groupConversationsByDate } from '@/lib/history';
import type { Conversation } from '@/types/chat';

interface SidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  desktopOpen: boolean;
  mobileOpen: boolean;
  userLabel: string;
  userEmail: string;
  isLoggedIn: boolean;
  onCloseDesktop: () => void;
  onCloseMobile: () => void;
  onNewChat: () => void;
  onSelect: (id: string) => void;
  onRename: (id: string, title: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onLogout: () => Promise<void>;
}

export default function Sidebar({
  conversations,
  activeId,
  desktopOpen,
  mobileOpen,
  userLabel,
  userEmail,
  isLoggedIn,
  onCloseDesktop,
  onCloseMobile,
  onNewChat,
  onSelect,
  onRename,
  onDelete,
  onLogout,
}: SidebarProps) {
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? conversations.filter((c) => c.title.toLowerCase().includes(q))
      : conversations;
    return groupConversationsByDate(filtered);
  }, [conversations, query]);

  const startRename = (conv: Conversation) => {
    setEditingId(conv.id);
    setDraftTitle(conv.title);
  };

  const commitRename = async (id: string) => {
    const clean = draftTitle.trim().slice(0, 60);
    setEditingId(null);
    if (!clean) return;
    await onRename(id, clean);
  };

  const content = (
    <div className="flex h-full flex-col bg-[#0e0e11] text-[#e6edf3]">
      {/* Brand + Collapse */}
      <div className="flex items-center justify-between border-b border-[#1f1f25] px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <img
            src="/RedzAI.png"
            alt="RedzAI"
            className="h-8 w-8 rounded-full border border-[#ff3b3b]/40 object-cover"
          />
          <div>
            <p className="text-sm font-bold leading-none text-white">RedzAI</p>
            <p className="mt-1 text-[10px] text-[#8b949e]">by Redy N.A</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseDesktop}
          title="Tutup sidebar"
          className="hidden rounded-lg p-1.5 text-[#8b949e] transition-colors hover:bg-[#1c1c22] hover:text-white md:inline-flex"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          title="Tutup sidebar"
          className="inline-flex rounded-lg p-1.5 text-[#8b949e] transition-colors hover:bg-[#1c1c22] hover:text-white md:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* New Chat + Search */}
      <div className="space-y-2.5 p-3">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ff3b3b] px-3.5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#e02e2e]"
        >
          <Plus className="h-4 w-4" /> Chat Baru
        </button>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6e7681]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari riwayat..."
            className="w-full rounded-xl border border-[#23232a] bg-[#141418] py-2 pl-9 pr-3 text-xs text-white placeholder-[#6e7681] focus:border-[#ff3b3b]/60 focus:outline-none"
          />
        </div>
      </div>

      {/* Grouped History List */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-4">
        {groups.length === 0 ? (
          <div className="px-3 py-10 text-center text-xs text-[#6e7681]">
            {query.trim()
              ? 'Riwayat tidak ditemukan.'
              : isLoggedIn
              ? 'Belum ada riwayat chat.'
              : 'Login untuk menyimpan riwayat chat.'}
          </div>
        ) : (
          groups.map((group) => (
            <div key={group.label} className="mb-4">
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-[#6e7681]">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((conv) => {
                  const isActive = conv.id === activeId;
                  const isEditing = editingId === conv.id;

                  return (
                    <div
                      key={conv.id}
                      className={`group flex items-center gap-1 rounded-xl px-2 py-1.5 transition-colors ${
                        isActive
                          ? 'bg-[#ff3b3b]/12 text-white ring-1 ring-[#ff3b3b]/30'
                          : 'text-[#c9d1d9] hover:bg-[#17171d]'
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex w-full items-center gap-1">
                          <input
                            autoFocus
                            value={draftTitle}
                            onChange={(e) => setDraftTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void commitRename(conv.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            maxLength={60}
                            className="min-w-0 flex-1 rounded-lg border border-[#ff3b3b]/50 bg-[#0a0a0c] px-2 py-1 text-xs text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void commitRename(conv.id)}
                            className="rounded-md p-1 text-[#ff3b3b] hover:bg-[#222228]"
                            title="Simpan"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-md p-1 text-[#8b949e] hover:bg-[#222228]"
                            title="Batal"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onSelect(conv.id);
                              onCloseMobile();
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left text-xs"
                          >
                            <MessageSquare
                              className={`h-3.5 w-3.5 shrink-0 ${
                                isActive ? 'text-[#ff3b3b]' : 'text-[#6e7681]'
                              }`}
                            />
                            <span className="truncate">{conv.title || 'Chat Baru'}</span>
                          </button>
                          <div className="flex shrink-0 items-center opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => startRename(conv)}
                              title="Ubah judul"
                              className="rounded-md p-1 text-[#8b949e] hover:bg-[#222228] hover:text-white"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDelete(conv.id)}
                              title="Hapus chat"
                              className="rounded-md p-1 text-[#8b949e] hover:bg-[#ff3b3b]/15 hover:text-[#ff5c5c]"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* User Footer */}
      {isLoggedIn && (
        <div className="flex items-center justify-between gap-2 border-t border-[#1f1f25] px-3.5 py-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">@{userLabel}</p>
            <p className="truncate text-[10px] text-[#6e7681]">{userEmail}</p>
          </div>
          <button
            type="button"
            onClick={() => void onLogout()}
            title="Keluar akun"
            className="shrink-0 rounded-lg border border-[#2a2a31] bg-[#16161b] p-2 text-[#8b949e] transition-colors hover:border-[#ff3b3b]/40 hover:text-[#ff5c5c]"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden h-full shrink-0 overflow-hidden border-r border-[#1f1f25] transition-all duration-200 md:block ${
          desktopOpen ? 'w-72' : 'w-0 border-r-0'
        }`}
      >
        <div className="h-full w-72">{content}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <button
            type="button"
            aria-label="Tutup overlay"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-[#24242b] shadow-2xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}