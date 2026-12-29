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

function isAbortError(err: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  if (typeof err === 'object' && err !== null && 'name' in err) {
    return (err as { name: unknown }).name === 'AbortError';
  }
  return false;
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
  const abortRef = useRef<AbortController | null>(null);
  const activeSessionRef = useRef(0);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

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
          activeSessionRef.current += 1;
          abortRef.current?.abort();
          abortRef.current = null;
          setSending(false);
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
      abortRef.current?.abort();
      unsubscribe?.();
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    };
  }, [loadConversations, showError]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: sending ? 'auto' : 'smooth' });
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
    activeSessionRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    setSending(false);
    setActiveConvId(null);
    setMessages([]);
    setInput('');
    setSelectedImage(null);
    setError(null);
  };

  const handleSelectConversation = (id: string) => {
    activeSessionRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    setSending(false);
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
    titleFallback: string,
    sessionId: number
  ): Promise<string> => {
    const saved = await saveConversationDoc(uid, convId, stored, titleFallback);

    if (!convId) {
      const title = saved.title ?? makeSmartTitle(titleFallback);
      setConversations((prev) => [
        { id: saved.id, title, messages: stored, updatedAt: saved.updatedAt },
        ...prev,
      ]);
      if (sessionId === activeSessionRef.current) {
        setActiveConvId(saved.id);
      }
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

  const upsertModelMessage = (modelMsgId: string, fullText: string, sessionId: number) => {
    if (sessionId !== activeSessionRef.current) return;
    setMessages((prev) => {
      const exists = prev.some((m) => m.id === modelMsgId);
      if (!exists) {
        return [...prev, { id: modelMsgId, role: 'model', text: fullText }];
      }
      return prev.map((m) => (m.id === modelMsgId ? { ...m, text: fullText } : m));
    });
  };

  const callChatApiStream = async (
    activeUser: User,
    text: string,
    history: StoredMessage[],
    image: ImagePayload | null,
    signal: AbortSignal,
    onChunk: (fullText: string) => void
  ): Promise<{ text: string; aborted: boolean }> => {
    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
    let fullText = '';

    try {
      const idToken = await activeUser.getIdToken();
      if (signal.aborted) {
        return { text: '', aborted: true };
      }

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ message: text, history: history.slice(-20), image }),
        signal,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(typeof data.error === 'string' ? data.error : `HTTP ${res.status}`);
      }
      if (!res.body) {
        throw new Error('Browser tidak mendukung streaming response.');
      }

      reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      const handleLine = (rawLine: string) => {
        const line = rawLine.replace(/\r$/, '');
        if (!line.startsWith('data:')) return;

        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') return;

        const parsed = JSON.parse(payload) as { text?: string; error?: string };
        if (parsed.error) throw new Error(parsed.error);
        if (typeof parsed.text === 'string' && parsed.text.length > 0) {
          fullText += parsed.text;
          if (!signal.aborted) onChunk(fullText);
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          handleLine(rawLine);
        }
      }

      if (buffer.trim()) {
        handleLine(buffer);
      }

      return { text: fullText, aborted: false };
    } catch (err) {
      if (isAbortError(err, signal)) {
        return { text: fullText, aborted: true };
      }
      throw err;
    } finally {
      reader?.releaseLock();
    }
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
    const modelMsgId = makeId();
    const sessionId = activeSessionRef.current;
    const controller = new AbortController();
    abortRef.current = controller;

    setMessages(nextMessages);
    setInput('');
    setSelectedImage(null);
    setError(null);
    setSending(true);

    let convId = activeConvId;
    try {
      const storedAfterUser = nextMessages.map((m) => ({ role: m.role, text: m.text }));
      convId = await persistConversation(user.uid, convId, storedAfterUser, displayText, sessionId);

      if (controller.signal.aborted || sessionId !== activeSessionRef.current) return;

      const result = await callChatApiStream(
        user,
        displayText,
        historyBefore,
        rawImage ?? null,
        controller.signal,
        (fullText) => upsertModelMessage(modelMsgId, fullText, sessionId)
      );

      if (result.text.trim() && sessionId === activeSessionRef.current) {
        const finalMessages = [...nextMessages, { id: modelMsgId, role: 'model' as const, text: result.text }];
        setMessages(finalMessages);
        await persistConversation(
          user.uid,
          convId,
          finalMessages.map((m) => ({ role: m.role, text: m.text })),
          displayText,
          sessionId
        );
      }
    } catch (err) {
      if (sessionId === activeSessionRef.current && !isAbortError(err, controller.signal)) {
        console.error('Send error:', err);
        showError((err as Error).message || 'Gagal menghubungi RedzAI.');
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setSending(false);
      }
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
    const modelMsgId = makeId();
    const sessionId = activeSessionRef.current;
    const controller = new AbortController();
    abortRef.current = controller;

    setMessages(nextMessages);
    setError(null);
    setSending(true);

    let convId = activeConvId;
    try {
      const storedAfterUser = nextMessages.map((m) => ({ role: m.role, text: m.text }));
      convId = await persistConversation(user.uid, convId, storedAfterUser, newText, sessionId);

      if (controller.signal.aborted || sessionId !== activeSessionRef.current) return;

      const result = await callChatApiStream(
        user,
        newText,
        baseMessages.map((m) => ({ role: m.role, text: m.text })),
        target.rawImage ?? null,
        controller.signal,
        (fullText) => upsertModelMessage(modelMsgId, fullText, sessionId)
      );

      if (result.text.trim() && sessionId === activeSessionRef.current) {
        const finalMessages = [...nextMessages, { id: modelMsgId, role: 'model' as const, text: result.text }];
        setMessages(finalMessages);
        await persistConversation(
          user.uid,
          convId,
          finalMessages.map((m) => ({ role: m.role, text: m.text })),
          newText,
          sessionId
        );
      }
    } catch (err) {
      if (sessionId === activeSessionRef.current && !isAbortError(err, controller.signal)) {
        showError((err as Error).message || 'Gagal mengirim ulang pesan.');
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setSending(false);
      }
    }
  };

  const handleRegenerate = async () => {
    if (sending || !user || messages.length < 2) return;
    const last = messages[messages.length - 1];
    const lastUser = messages[messages.length - 2];
    if (last.role !== 'model' || lastUser.role !== 'user') return;

    const previousMessages = messages;
    const withoutLastAi = messages.slice(0, -1);
    const historyBeforeLastUser: StoredMessage[] = messages
      .slice(0, -2)
      .map((m) => ({ role: m.role, text: m.text }));

    const modelMsgId = makeId();
    const sessionId = activeSessionRef.current;
    const controller = new AbortController();
    abortRef.current = controller;

    setMessages(withoutLastAi);
    setError(null);
    setSending(true);

    try {
      const result = await callChatApiStream(
        user,
        lastUser.text,
        historyBeforeLastUser,
        lastUser.rawImage ?? null,
        controller.signal,
        (fullText) => upsertModelMessage(modelMsgId, fullText, sessionId)
      );

      if (sessionId !== activeSessionRef.current) return;

      if (result.text.trim()) {
        const finalMessages = [...withoutLastAi, { id: modelMsgId, role: 'model' as const, text: result.text }];
        setMessages(finalMessages);
        await persistConversation(
          user.uid,
          activeConvId,
          finalMessages.map((m) => ({ role: m.role, text: m.text })),
          lastUser.text,
          sessionId
        );
      } else {
        setMessages(previousMessages);
      }
    } catch (err) {
      if (sessionId === activeSessionRef.current && !isAbortError(err, controller.signal)) {
        setMessages(previousMessages);
        showError((err as Error).message || 'Gagal mengulangi jawaban.');
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setSending(false);
      }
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

      <main className="relative flex min-w-0 flex-1 flex-col bg-[#0a0a0c]">
        {/* Sticky Glassmorphism Header (RedzAI) */}
        <header className="absolute inset-x-0 top-0 z-20 flex min-h-14 items-center justify-between border-b border-white/[0.08] bg-[#0a0a0c]/55 px-3 pt-[env(safe-area-inset-top)] shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl backdrop-saturate-150 sm:px-4">
          <div className="relative z-10 flex items-center gap-2">
            {!desktopSidebarOpen && (
              <button
                type="button"
                onClick={() => setDesktopSidebarOpen(true)}
                title="Buka sidebar"
                className="hidden rounded-lg p-2 text-[#8b949e] transition-colors hover:bg-white/[0.06] hover:text-white md:inline-flex"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              title="Buka menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#a1a1aa] transition-colors hover:bg-white/[0.06] hover:text-white md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Brand pill di desktop */}
            <div className="hidden items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.05] px-3.5 py-1.5 backdrop-blur-md md:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#ff3b3b] shadow-[0_0_8px_#ff3b3b]" />
              <span className="text-xs font-semibold tracking-wide text-white">RedzAI</span>
            </div>
          </div>

          {/* Brand pill rata tengah di mobile */}
          <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 md:hidden">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.05] px-3.5 py-1.5 shadow-[0_2px_12px_rgba(0,0,0,0.25)] backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-[#ff3b3b] shadow-[0_0_8px_#ff3b3b]" />
              <span className="text-xs font-semibold tracking-wide text-white">RedzAI</span>
            </div>
          </div>

          <div className="relative z-10 flex items-center">
            {authReady && !user && (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#ff3b3b] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#e02e2e] sm:px-3.5"
              >
                <LogIn className="h-3.5 w-3.5" /> Masuk
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Chat Viewport (melintas di belakang header glassmorphism) */}
        <div className="flex-1 overflow-y-auto px-4 pb-6 pt-[calc(3.5rem+env(safe-area-inset-top)+0.75rem)] sm:px-6 sm:pt-20">
          {messages.length === 0 ? (
            <div className="mx-auto flex min-h-full max-w-2xl flex-col items-center justify-center py-4 sm:py-8">
              <div className="mb-3.5 flex h-14 w-14 items-center justify-center rounded-full border border-[#ff3b3b]/40 bg-[#141418] p-1 shadow-[0_0_40px_rgba(255,59,59,0.18)] sm:mb-4 sm:h-16 sm:w-16">
                <img src="/RedzAI.png" alt="RedzAI" className="h-full w-full rounded-full object-cover" />
              </div>

              <div className="mb-1.5 inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-widest text-[#ff5c5c] sm:text-[11px]">
                <Sparkles className="h-3 w-3" /> Asisten AI Lo
              </div>

              <h1 className="px-2 text-center text-[22px] font-bold leading-tight tracking-tight text-white sm:text-3xl">
                Halo @{getDisplayName(user)}, mau bahas apa hari ini?
              </h1>
              <p className="mt-2 max-w-xs text-center text-[13px] leading-relaxed text-[#8b949e] sm:max-w-md sm:text-sm">
                Tanya soal hitungan, debug kode, ringkas materi, atau langsung paste gambar ke kolom chat.
              </p>

              {/* Mobile: 2x2 ringkas & lega | Desktop: 2x2 lengkap dengan preview */}
              <div className="mt-7 grid w-full grid-cols-2 gap-2.5 sm:mt-8 sm:gap-3">
                {PROMPT_STARTERS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => void sendPrompt(item.prompt, null)}
                      className="group flex min-h-[84px] flex-col items-start justify-between gap-2 rounded-2xl border border-[#23232a] bg-[#111114]/90 p-3.5 text-left transition-all hover:border-[#ff3b3b]/50 hover:bg-[#16161b] active:scale-[0.98] sm:min-h-0 sm:justify-start sm:p-4"
                    >
                      <Icon className="h-4 w-4 text-[#ff3b3b] transition-transform group-hover:scale-110" />
                      <span className="text-[13px] font-medium leading-snug text-[#e6edf3] sm:text-sm sm:font-semibold sm:text-white">
                        {item.title}
                      </span>
                      <span className="hidden text-xs text-[#8b949e] sm:line-clamp-2">
                        {item.preview ?? item.prompt}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 sm:gap-6">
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

              {sending && messages[messages.length - 1]?.role !== 'model' && (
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
          onStop={handleStop}
        />
      </main>

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}