"use client";

import { useEffect } from "react";
import { logEvent } from "@/lib/logger";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logEvent("error", {
      event: "ui.global_error",
      digest: error.digest,
      errorName: error.name,
    });
  }, [error]);

  return (
    <html lang="id">
      <body className="flex min-h-dvh flex-col items-center justify-center bg-[#0a0a0c] px-6 text-center font-sans text-[#e6edf3]">
        <h1 className="text-xl font-bold text-white">Aplikasi Bermasalah</h1>
        <p className="mt-2 max-w-sm text-sm text-[#8b949e]">
          Terjadi kesalahan tak terduga. Klik tombol di bawah untuk memuat ulang RedzAI.
        </p>
        {error.digest && (
          <p className="mt-3 font-mono text-xs text-[#6e7681]">
            Ref: {error.digest}
          </p>
        )}
        <button
          type="button"
          onClick={() => reset()}
          className="mt-6 rounded-xl bg-[#ff3b3b] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Muat Ulang
        </button>
      </body>
    </html>
  );
}