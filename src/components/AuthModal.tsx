'use client';

import { useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { AlertCircle, Check, Loader2, X } from 'lucide-react';
import { getFirebaseClient } from '@/lib/firebase';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export default function AuthModal({ open, onClose }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (!open) return null;

  const mapAuthError = (code?: string) => {
    switch (code) {
      case 'auth/email-already-in-use':
        return 'Email sudah terdaftar. Silakan masuk.';
      case 'auth/invalid-credential':
        return 'Email atau password salah.';
      case 'auth/invalid-email':
        return 'Format email tidak valid.';
      case 'auth/weak-password':
        return 'Password terlalu lemah (minimal 8 karakter).';
      case 'auth/too-many-requests':
        return 'Terlalu banyak percobaan. Coba beberapa saat lagi.';
      case 'auth/popup-closed-by-user':
        return 'Popup login Google ditutup sebelum selesai.';
      case 'auth/network-request-failed':
        return 'Koneksi gagal. Periksa internet kamu.';
      default:
        return 'Gagal memproses akun. Periksa kembali data kamu.';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!email.trim() || password.length < 8) {
      setError('Masukkan email valid dan password minimal 8 karakter.');
      return;
    }

    setLoading(true);
    try {
      const { auth } = getFirebaseClient();
      if (mode === 'register') {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
      setEmail('');
      setPassword('');
      onClose();
    } catch (err) {
      const code = (err as { code?: string }).code;
      setError(mapAuthError(code));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const { auth, googleProvider } = getFirebaseClient();
      await signInWithPopup(auth, googleProvider);
      onClose();
    } catch (err) {
      const code = (err as { code?: string }).code;
      setError(mapAuthError(code));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError(null);
    setInfo(null);
    if (!email.trim()) {
      setError('Isi alamat email dulu untuk mengirim tautan reset password.');
      return;
    }
    setLoading(true);
    try {
      const { auth } = getFirebaseClient();
      await sendPasswordResetEmail(auth, email.trim());
      setInfo('Tautan reset password sudah dikirim ke email kamu.');
    } catch (err) {
      const code = (err as { code?: string }).code;
      setError(mapAuthError(code));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-sm rounded-3xl border border-[#2a2a31] bg-[#111114] p-7 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup modal"
          className="absolute right-4 top-4 rounded-full p-1.5 text-[#8b949e] transition-colors hover:bg-[#1e1e24] hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-6 text-center">
          <img
            src="/RedzAI.png"
            alt="RedzAI"
            className="mx-auto mb-3 h-14 w-14 rounded-full border border-[#ff3b3b]/40 object-cover"
          />
          <h2 className="text-xl font-bold text-white">
            {mode === 'login' ? 'Masuk ke RedzAI' : 'Buat Akun RedzAI'}
          </h2>
          <p className="mt-1 text-xs text-[#8b949e]">
            Simpan & sinkronkan seluruh riwayat chat kamu di cloud.
          </p>
        </div>

        <div className="mb-5 flex rounded-xl border border-[#23232a] bg-[#0a0a0c] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
              setInfo(null);
            }}
            className={`flex-1 rounded-lg py-2 text-xs font-medium transition-all ${
              mode === 'login' ? 'bg-[#1c1c22] text-white' : 'text-[#8b949e] hover:text-white'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
              setInfo(null);
            }}
            className={`flex-1 rounded-lg py-2 text-xs font-medium transition-all ${
              mode === 'register' ? 'bg-[#1c1c22] text-white' : 'text-[#8b949e] hover:text-white'
            }`}
          >
            Daftar
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="auth-email" className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#8b949e]">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="w-full rounded-xl border border-[#2a2a31] bg-[#0a0a0c] px-3.5 py-2.5 text-sm text-white placeholder-[#55555f] focus:border-[#ff3b3b]/70 focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="auth-password" className="text-[11px] font-semibold uppercase tracking-wider text-[#8b949e]">
                Password
              </label>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={loading}
                  className="text-[11px] text-[#ff5c5c] transition-colors hover:text-[#ff8080]"
                >
                  Lupa password?
                </button>
              )}
            </div>
            <input
              id="auth-password"
              type="password"
              required
              minLength={8}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 8 karakter"
              className="w-full rounded-xl border border-[#2a2a31] bg-[#0a0a0c] px-3.5 py-2.5 text-sm text-white placeholder-[#55555f] focus:border-[#ff3b3b]/70 focus:outline-none"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-[#ff3b3b]/30 bg-[#ff3b3b]/10 px-3 py-2 text-xs text-[#ff8080]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {info && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{info}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ff3b3b] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#e02e2e] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'login' ? 'Masuk Sekarang' : 'Daftar & Masuk'}
          </button>
        </form>

        <div className="my-4 flex items-center gap-3 text-[11px] uppercase tracking-wider text-[#666672]">
          <div className="h-px flex-1 bg-[#24242b]" />
          <span>atau</span>
          <div className="h-px flex-1 bg-[#24242b]" />
        </div>

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#2c2c34] bg-[#16161b] py-2.5 text-sm font-medium text-[#e6edf3] transition-colors hover:border-[#44444f] hover:bg-[#1d1d24] disabled:opacity-60"
        >
          <span className="font-bold text-[#ff3b3b]">G</span>
          Lanjutkan dengan Google
        </button>
      </div>
    </div>
  );
}