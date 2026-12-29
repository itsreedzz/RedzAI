'use client';

import { RotateCw, WifiOff } from 'lucide-react';

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[#0a0a0c] px-6 text-center text-[#e6edf3]">
      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#ff3b3b]/30 bg-[#ff3b3b]/10 text-[#ff5c5c]">
        <WifiOff className="h-7 w-7" />
      </div>
      <h1 className="text-xl font-bold text-white">Koneksi Terputus</h1>
      <p className="mt-2 max-w-sm text-sm text-[#8b949e]">
        Kamu sedang offline. Periksa koneksi internetmu lalu muat ulang untuk lanjut memakai RedzAI.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#ff3b3b] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#e02e2e]"
      >
        <RotateCw className="h-4 w-4" />
        Coba Lagi
      </button>
    </main>
  );
}