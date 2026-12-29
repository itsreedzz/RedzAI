"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCw } from "lucide-react";
import { logEvent } from "@/lib/logger";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logEvent("error", {
      event: "ui.route_error",
      digest: error.digest,
      errorName: error.name,
    });
  }, [error]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[#0a0a0c] px-6 text-center text-[#e6edf3]">
      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#ff3b3b]/30 bg-[#ff3b3b]/10 text-[#ff5c5c]">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <h1 className="text-xl font-bold text-white">Terjadi Kesalahan</h1>
      <p className="mt-2 max-w-sm text-sm text-[#8b949e]">
        Halaman mengalami gangguan sementara. Coba muat ulang bagian ini.
      </p>
      {error.digest && (
        <p className="mt-3 font-mono text-[11px] text-[#6e7681]">
          Ref: {error.digest}
        </p>
      )}
      <button
        type="button"
        onClick={() => reset()}
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#ff3b3b] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#e02e2e]"
      >
        <RotateCw className="h-4 w-4" />
        Coba Lagi
      </button>
    </main>
  );
}