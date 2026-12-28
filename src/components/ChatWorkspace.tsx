'use client';

import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertCircle,
  BookOpen,
  Calculator,
  Code2,
  LogIn,
  Menu,
  PanelLeftOpen,
  ScanSearch,
  Sparkles,
  Upload,
  X,
  type LucideIcon,
} from 'lucide-react';
import { getFirebaseClient } from '@/lib/firebase';
import { makeId, makeSmartTitle } from '@/lib/history';
import { compressImageFile, type ProcessedImage } from '@/lib/image';
import type { ChatMessage, Conversation, ImagePayload, StoredMessage } from '@/types/chat';
import AuthModal from './AuthModal';
import Composer from './Composer';
import MessageBubble from './MessageBubble';
import Sidebar from './Sidebar';

interface PromptStarter {
  icon: LucideIcon;
  title: string;
  preview?: string;
  prompt: string;
}

const PROMPT_STARTERS: PromptStarter[] = [
  {
    icon: Calculator,
    title: 'Bahas soal Matematika',
    preview: 'Bantu gue selesaiin soal integral ∫₀² (3x² - 2x + 1) dx lengkap step-by-step dong.',
    prompt: 'Bantu gue selesaiin soal integral $\\int_0^2 (3x^2 - 2x + 1)\\,dx$ lengkap step-by-step dong.',
  },
  {
    icon: Code2,
    title: 'Review & debug kode',
    preview: 'Jelasin perbedaan list comprehension vs for loop di Python pakai contoh kode & tabel singkat.',
    prompt: 'Jelasin perbedaan list comprehension vs for loop di Python pakai contoh kode & tabel singkat.',
  },
  {
    icon: BookOpen,
    title: 'Ringkas materi belajar',
    prompt: 'Rangkumin konsep dasar Exploratory Data Analysis (EDA) buat pemula dalam poin yang gampang diinget.',
  },
  {
    icon: ScanSearch,
    title: 'Tips analisis gambar',
    prompt: 'Kasih tahu jenis gambar atau soal apa aja yang bisa gue kirim buat lo analisis bareng!',
  },
];

function getDisplayName(user: User | null): string {
  if (!user) return 'Sobat';
  if (user.displayName) return user.displayName.split(' ')[0];
  return user.email ? user.email.split('@')[0] : 'Sobat';
}

async function saveConversationDoc(
  uid: string,
  convId: string | null,
  stored: StoredMessage[],
  titleFallback: string
): Promise<{ id: string; title?: string; updatedAt: number }> {
  const { db } = getFirebaseClient();
  const now = Date.now();

  if (!convId) {
    const title = makeSmartTitle(titleFallback);
    const docRef = await addDoc(collection(db, 'users', uid, 'conversations'), {
      title,
      messages: stored,
      updatedAt: now,
    });
    return { id: docRef.id, title, updatedAt: now };
  }

  await updateDoc(doc(db, 'users', uid, 'conversations', convId), {
    messages: stored,
    updatedAt: now,
  });
  return { id: convId, updatedAt: now };
}

export default function ChatWorkspace() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [input, setInput] = useState('');
  const [selectedImage, setSelectedImage] = useState<ProcessedImage | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const dragCounterRef = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showError = useCallback((msg: string) => {
    setError(msg);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => setError(null), 5000);
  }, []);

  const loadConversations = useCallback(
    async (uid: string) => {
      try {
        const { db } = getFirebaseClient();
        const snapshot = await getDocs(collection(db, 'users', uid, 'conversations'));
        const list: Conversation[] = snapshot.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: typeof data.title === 'string' ? data.title : 'Chat Baru',
              messages: Array.isArray(data.messages) ? (data.messages as StoredMessage[]) : [],
              updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : 0,
            };
          })
          .sort((a, b) => b.updatedAt - a.updatedAt);

        setConversations(list);
      } catch (err) {
        console.error('Load conversations error:', err);
        showError('Gagal memuat riwayat chat dari cloud.');
      }
    },
    [showError]
  );

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    try {
      const { auth } = getFirebaseClient();
      unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
        if (!active) return;
        if (nextUser?.isAnonymous) {
          await signOut(auth);
          return;
        }
        setUser(nextUser);
        setAuthReady(true);

        if (nextUser) {
          setAuthModalOpen(false);
          await loadConversations(nextUser.uid);
        } else {
          setConversations([]);
          setActiveConvId(null);
          setMessages([]);
          setAuthModalOpen(true);
        }
      });
    } catch (err) {
      console.error('Firebase init error:', err);
      queueMicrotask(() => {
        if (!active) return;
        setAuthReady(true);
        showError('Gagal menginisialisasi Firebase. Cek file .env.local.');
      });
    }

    return () => {
      active = false;
      unsubscribe?.();
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    };
  }, [loadConversations, showError]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handlePickFile = async (file: File) => {
    try {
      const processed = await compressImageFile(file);
      setSelectedImage(processed);
    } catch (err) {
      showError((err as Error).message || 'Gagal memproses gambar.');
    }
  };

  const handleNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setInput('');
    setSelectedImage(null);
    setError(null);
  };

  const handleSelectConversation = (id: string) => {
    const conv = conversations.find((c) => c.id === id);
    if (!conv) return;
    setActiveConvId(conv.id);
    setMessages(conv.messages.map((m) => ({ id: makeId(), role: m.role, text: m.text })));
    setError(null);
  };

  const persistConversation = async (
    uid: string,
    convId: string | null,
    stored: StoredMessage[],
    titleFallback: string
  ): Promise<string> => {
    const saved = await saveConversationDoc(uid, convId, stored, titleFallback);

    if (!convId) {
      const title = saved.title ?? makeSmartTitle(titleFallback);
      setConversations((prev) => [
        { id: saved.id, title, messages: stored, updatedAt: saved.updatedAt },
        ...prev,
      ]);
      setActiveConvId(saved.id);
      return saved.id;
    }

    setConversations((prev) => {
      const target = prev.find((c) => c.id === convId);
      if (!target) return prev;
      const updated: Conversation = {
        ...target,
        messages: stored,
        updatedAt: saved.updatedAt,
      };
      return [updated, ...prev.filter((c) => c.id !== convId)];
    });
    return saved.id;
  };

  const callChatApi = async (
    activeUser: User,
    text: string,
    history: StoredMessage[],
    image: ImagePayload | null
  ): Promise<string> => {
    const idToken = await activeUser.getIdToken();
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ message: text, history: history.slice(-20), image }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(typeof data.error === 'string' ? data.error : `HTTP ${res.status}`);
    }
    if (typeof data.text !== 'string' || !data.text.trim()) {
      throw new Error('Jawaban AI kosong.');
    }
    return data.text;
  };

  const sendPrompt = async (
    promptText: string,
    imageOverride?: ProcessedImage | null
  ) => {
    if (sending) return;
    if (!user) {
      setAuthModalOpen(true);
      return;
    }

    const activeImage = imageOverride !== undefined ? imageOverride : selectedImage;
    const displayText = promptText.trim() || (activeImage ? 'Tolong analisis gambar ini.' : '');
    if (!displayText && !activeImage) return;

    const historyBefore: StoredMessage[] = messages.map((m) => ({ role: m.role, text: m.text }));
    const rawImage: ImagePayload | undefined = activeImage
      ? { mimeType: activeImage.mimeType, data: activeImage.data }
      : undefined;

    const userMsg: ChatMessage = {
      id: makeId(),
      role: 'user',
      text: displayText,
      previewImage: activeImage?.dataUrl,
      rawImage,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setSelectedImage(null);
    setError(null);
    setSending(true);

    let convId = activeConvId;
    try {
      const storedAfterUser = nextMessages.map((m) => ({ role: m.role, text: m.text }));
      convId = await persistConversation(user.uid, convId, storedAfterUser, displayText);

      const aiText = await callChatApi(user, displayText, historyBefore, rawImage ?? null);
      const modelMsg: ChatMessage = { id: makeId(), role: 'model', text: aiText };
      const finalMessages = [...nextMessages, modelMsg];
      setMessages(finalMessages);

      await persistConversation(
        user.uid,
        convId,
        finalMessages.map((m) => ({ role: m.role, text: m.text })),
        displayText
      );
    } catch (err) {
      console.error('Send error:', err);
      showError((err as Error).message || 'Gagal menghubungi RedzAI.');
    } finally {
      setSending(false);
    }
  };

  const handleEditResend = async (index: number, newText: string) => {
    if (sending || !user) return;
    const target = messages[index];
    if (!target || target.role !== 'user') return;

    const baseMessages = messages.slice(0, index);
    const updatedUserMsg: ChatMessage = {
      ...target,
      id: makeId(),
      text: newText,
    };
    const nextMessages = [...baseMessages, updatedUserMsg];

    setMessages(nextMessages);
    setError(null);
    setSending(true);

    let convId = activeConvId;
    try {
      const storedAfterUser = nextMessages.map((m) => ({ role: m.role, text: m.text }));
      convId = await persistConversation(user.uid, convId, storedAfterUser, newText);

      const aiText = await callChatApi(
        user,
        newText,
        baseMessages.map((m) => ({ role: m.role, text: m.text })),
        target.rawImage ?? null
      );
      const modelMsg: ChatMessage = { id: makeId(), role: 'model', text: aiText };
      const finalMessages = [...nextMessages, modelMsg];
      setMessages(finalMessages);

      await persistConversation(
        user.uid,
        convId,
        finalMessages.map((m) => ({ role: m.role, text: m.text })),
        newText
      );
    } catch (err) {
      showError((err as Error).message || 'Gagal mengirim ulang pesan.');
    } finally {
      setSending(false);
    }
  };

  const handleRegenerate = async () => {
    if (sending || !user || messages.length < 2) return;
    const last = messages[messages.length - 1];
    const lastUser = messages[messages.length - 2];
    if (last.role !== 'model' || lastUser.role !== 'user') return;

    const withoutLastAi = messages.slice(0, -1);
    const historyBeforeLastUser: StoredMessage[] = messages
      .slice(0, -2)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages(withoutLastAi);
    setError(null);
    setSending(true);

    try {
      const aiText = await callChatApi(
        user,
        lastUser.text,
        historyBeforeLastUser,
        lastUser.rawImage ?? null
      );
      const finalMessages = [...withoutLastAi, { id: makeId(), role: 'model' as const, text: aiText }];
      setMessages(finalMessages);

      await persistConversation(
        user.uid,
        activeConvId,
        finalMessages.map((m) => ({ role: m.role, text: m.text })),
        lastUser.text
      );
    } catch (err) {
      setMessages(messages);
      showError((err as Error).message || 'Gagal mengulangi jawaban.');
    } finally {
      setSending(false);
    }
  };

  const handleRename = async (id: string, title: string) => {
    if (!user) return;
    try {
      const { db } = getFirebaseClient();
      await updateDoc(doc(db, 'users', user.uid, 'conversations', id), { title });
      setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)));
    } catch {
      showError('Gagal mengubah judul chat.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!user || !confirm('Yakin mau menghapus riwayat chat ini?')) return;
    try {
      const { db } = getFirebaseClient();
      await deleteDoc(doc(db, 'users', user.uid, 'conversations', id));
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConvId === id) handleNewChat();
    } catch {
      showError('Gagal menghapus riwayat chat.');
    }
  };

  const handleLogout = async () => {
    if (!confirm('Yakin mau keluar akun?')) return;
    try {
      const { auth } = getFirebaseClient();
      await signOut(auth);
      setMobileSidebarOpen(false);
    } catch {
      showError('Gagal keluar akun.');
    }
  };

  // Drag & Drop gambar di seluruh area chat
  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragCounterRef.current += 1;
    if (e.dataTransfer.types.includes('Files')) setIsDragging(true);
  };
  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
    if (dragCounterRef.current === 0) setIsDragging(false);
  };
  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };
  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragCounterRef.current = 0;
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) void handlePickFile(file);
  };

  return (
    <div
      className="relative flex h-[100dvh] w-full overflow-hidden bg-[#0a0a0c]"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* Drag overlay */}
      {isDragging && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center border-2 border-dashed border-[#ff3b3b] bg-black/75 backdrop-blur-xs">
          <div className="flex flex-col items-center gap-2 text-white">
            <Upload className="h-10 w-10 text-[#ff3b3b]" />
            <p className="text-sm font-semibold">Lepas gambar di sini untuk dianalisis</p>
          </div>
        </div>
      )}

      <Sidebar
        conversations={conversations}
        activeId={activeConvId}
        desktopOpen={desktopSidebarOpen}
        mobileOpen={mobileSidebarOpen}
        userLabel={getDisplayName(user)}
        userEmail={user?.email ?? ''}
        isLoggedIn={Boolean(user)}
        onCloseDesktop={() => setDesktopSidebarOpen(false)}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onNewChat={handleNewChat}
        onSelect={handleSelectConversation}
        onRename={handleRename}
        onDelete={handleDelete}
        onLogout={handleLogout}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#1b1b21] bg-[#0a0a0c]/90 px-4 backdrop-blur-md">
          <div className="flex items-center gap-2">
            {!desktopSidebarOpen && (
              <button
                type="button"
                onClick={() => setDesktopSidebarOpen(true)}
                title="Buka sidebar"
                className="hidden rounded-lg p-2 text-[#8b949e] transition-colors hover:bg-[#17171c] hover:text-white md:inline-flex"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              title="Buka menu"
              className="inline-flex rounded-lg p-2 text-[#8b949e] transition-colors hover:bg-[#17171c] hover:text-white md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#24242b] bg-[#121216] px-3 py-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[#ff3b3b]" />
              <span className="text-xs font-medium text-[#e6edf3]">RedzAI</span>
              <span className="text-[10px] text-[#6e7681]">v2.0</span>
            </div>
          </div>

          {authReady && !user && (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#ff3b3b] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#e02e2e]"
            >
              <LogIn className="h-3.5 w-3.5" /> Masuk
            </button>
          )}
        </header>

        {/* Scrollable Chat Viewport */}
        <div className="flex-1 overflow-y-auto px-4 py-6">
          {messages.length === 0 ? (
            <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center py-8">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-[#ff3b3b]/40 bg-[#141418] p-1 shadow-[0_0_40px_rgba(255,59,59,0.18)]">
                <img src="/RedzAI.png" alt="RedzAI" className="h-full w-full rounded-full object-cover" />
              </div>

              <div className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-widest text-[#ff5c5c]">
                <Sparkles className="h-3 w-3" /> Asisten AI Lo
              </div>

              <h1 className="text-center text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Halo @{getDisplayName(user)}, mau bahas apa hari ini?
              </h1>
              <p className="mt-2 max-w-md text-center text-sm text-[#8b949e]">
                Tanya soal hitungan, debug kode, ringkas materi, atau langsung paste gambar ke kolom chat.
              </p>

              <div className="mt-8 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
                {PROMPT_STARTERS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => void sendPrompt(item.prompt, null)}
                      className="group flex flex-col items-start gap-2 rounded-2xl border border-[#23232a] bg-[#111114] p-4 text-left transition-all hover:border-[#ff3b3b]/50 hover:bg-[#16161b]"
                    >
                      <Icon className="h-4 w-4 text-[#ff3b3b] transition-transform group-hover:scale-110" />
                      <span className="text-sm font-semibold text-white">{item.title}</span>
                      <span className="line-clamp-2 text-xs text-[#8b949e]">
                        {item.preview ?? item.prompt}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
              {messages.map((msg, idx) => (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  disabled={sending}
                  canRegenerate={
                    msg.role === 'model' &&
                    idx === messages.length - 1 &&
                    idx > 0 &&
                    messages[idx - 1].role === 'user'
                  }
                  onEditResend={(newText) => void handleEditResend(idx, newText)}
                  onRegenerate={() => void handleRegenerate()}
                />
              ))}

              {sending && (
                <div className="flex items-start gap-3">
                  <img
                    src="/RedzAI.png"
                    alt="RedzAI"
                    className="h-8 w-8 shrink-0 rounded-full border border-[#ff3b3b]/35 object-cover"
                  />
                  <div className="flex h-10 items-center gap-1.5 rounded-2xl border border-[#23232a] bg-[#121216] px-4">
                    <span className="rz-dot h-1.5 w-1.5 rounded-full bg-[#ff3b3b]" />
                    <span className="rz-dot h-1.5 w-1.5 rounded-full bg-[#ff3b3b]" />
                    <span className="rz-dot h-1.5 w-1.5 rounded-full bg-[#ff3b3b]" />
                  </div>
                </div>
              )}

              <div ref={endRef} />
            </div>
          )}
        </div>

        {/* Floating Error Toast */}
        {error && (
          <div className="mx-auto w-full max-w-3xl px-4 pb-1">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#ff3b3b]/40 bg-[#ff3b3b]/10 px-3.5 py-2 text-xs text-[#ff8a8a]">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                className="rounded-md p-0.5 hover:bg-[#ff3b3b]/20"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <Composer
          value={input}
          image={selectedImage}
          sending={sending}
          onChange={setInput}
          onPickFile={(file) => void handlePickFile(file)}
          onClearImage={() => setSelectedImage(null)}
          onSubmit={() => void sendPrompt(input)}
        />
      </main>

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}