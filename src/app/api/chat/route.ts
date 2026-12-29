import { NextRequest, NextResponse } from 'next/server';
import { getRequestId, logEvent } from '@/lib/logger';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_MESSAGE_LENGTH = 4000;
const MAX_HISTORY_ITEMS = 20;
const MAX_IMAGE_BASE64_LENGTH = 1_500_000;

const requestSchema = z.object({
  message: z.string().trim().max(MAX_MESSAGE_LENGTH).default(''),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'model']),
        text: z.string().max(MAX_MESSAGE_LENGTH),
      })
    )
    .max(MAX_HISTORY_ITEMS)
    .default([]),
  image: z
    .object({
      mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
      data: z
        .string()
        .min(1)
        .max(MAX_IMAGE_BASE64_LENGTH)
        .regex(/^[A-Za-z0-9+/=]+$/),
    })
    .nullable()
    .optional(),
});

interface GeminiStreamChunk {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string; thought?: boolean }>;
    };
    finishReason?: string;
  }>;
  error?: { message?: string };
}

function getAllowedOrigins(): Set<string> {
  const origins = new Set<string>(['https://redzai.vercel.app']);
  if (process.env.NODE_ENV !== 'production') {
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
  }
  if (process.env.EXTRA_ALLOWED_ORIGIN) {
    origins.add(process.env.EXTRA_ALLOWED_ORIGIN.trim());
  }
  return origins;
}

function buildCorsHeaders(origin: string | null, requestId?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Request-Id',
    'Access-Control-Expose-Headers': 'X-Request-Id',
  };
  if (requestId) {
    headers['X-Request-Id'] = requestId;
  }
  if (origin && getAllowedOrigins().has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Vary'] = 'Origin';
  }
  return headers;
}

function extractChunkText(rawLine: string): { text?: string; error?: string } | null {
  const line = rawLine.replace(/\r$/, '').trim();
  if (!line.startsWith('data:')) return null;

  const payload = line.slice(5).trim();
  if (!payload || payload === '[DONE]') return null;

  const parsed = JSON.parse(payload) as GeminiStreamChunk;
  if (parsed.error?.message) {
    return { error: 'AI gagal memproses permintaan saat streaming.' };
  }

  const parts = parsed.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return null;

  const text = parts
    .filter((p) => typeof p.text === 'string' && p.thought !== true)
    .map((p) => p.text ?? '')
    .join('');

  return text ? { text } : null;
}

export async function OPTIONS(req: NextRequest) {
  const requestId = getRequestId(req);
  const origin = req.headers.get('origin');
  const cors = buildCorsHeaders(origin, requestId);
  if (origin && !getAllowedOrigins().has(origin)) {
    return NextResponse.json({ error: 'Origin tidak diizinkan.' }, { status: 403, headers: cors });
  }
  return new NextResponse(null, { status: 204, headers: cors });
}

export async function POST(req: NextRequest) {
  const requestId = getRequestId(req);
  const startedAt = Date.now();
  const origin = req.headers.get('origin');
  const cors = buildCorsHeaders(origin, requestId);

  if (origin && !getAllowedOrigins().has(origin)) {
    logEvent('warn', {
      event: 'chat.origin_blocked',
      requestId,
      hasOrigin: Boolean(origin),
    });
    return NextResponse.json({ error: 'Origin tidak diizinkan.' }, { status: 403, headers: cors });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const verifyKey = process.env.FIREBASE_VERIFY_KEY;
  if (!apiKey || !verifyKey) {
    logEvent('error', {
      event: 'chat.config_missing',
      requestId,
      durationMs: Date.now() - startedAt,
      hasGeminiKey: Boolean(apiKey),
      hasVerifyKey: Boolean(verifyKey),
    });
    return NextResponse.json(
      { error: 'Konfigurasi server belum lengkap.' },
      { status: 500, headers: cors }
    );
  }

  // 1. Verifikasi Firebase ID Token
  const authHeader = req.headers.get('authorization') ?? '';
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!idToken) {
    logEvent('warn', {
      event: 'chat.auth_missing',
      requestId,
      durationMs: Date.now() - startedAt,
    });
    return NextResponse.json(
      { error: 'Silakan login terlebih dahulu.' },
      { status: 401, headers: cors }
    );
  }

  let safeName = 'Sobat';
  try {
    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(verifyKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        cache: 'no-store',
      }
    );

    if (!verifyRes.ok) {
      logEvent('warn', {
        event: 'chat.auth_invalid',
        requestId,
        status: verifyRes.status,
        durationMs: Date.now() - startedAt,
      });
      return NextResponse.json(
        { error: 'Sesi login tidak valid atau sudah berakhir.' },
        { status: 401, headers: cors }
      );
    }

    const verifyData = await verifyRes.json();
    const user = verifyData.users?.[0];
    if (!user || user.disabled || !user.email) {
      logEvent('warn', {
        event: 'chat.auth_forbidden',
        requestId,
        disabled: Boolean(user?.disabled),
        durationMs: Date.now() - startedAt,
      });
      return NextResponse.json(
        { error: 'Gunakan akun terdaftar yang aktif untuk memakai chat.' },
        { status: 403, headers: cors }
      );
    }

    const rawName: string = user.displayName || user.email.split('@')[0] || 'Sobat';
    safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 30) || 'Sobat';
  } catch (err) {
    logEvent('error', {
      event: 'chat.auth_verify_error',
      requestId,
      durationMs: Date.now() - startedAt,
      errorName: err instanceof Error ? err.name : 'UnknownError',
    });
    return NextResponse.json(
      { error: 'Gagal memverifikasi sesi.' },
      { status: 500, headers: cors }
    );
  }

  // 2. Validasi payload dengan Zod
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    logEvent('warn', {
      event: 'chat.invalid_json',
      requestId,
      durationMs: Date.now() - startedAt,
    });
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400, headers: cors });
  }

  const parsed = requestSchema.safeParse(rawBody);
  if (!parsed.success) {
    logEvent('warn', {
      event: 'chat.invalid_payload',
      requestId,
      durationMs: Date.now() - startedAt,
    });
    return NextResponse.json(
      { error: 'Payload tidak valid atau melebihi batas ukuran.' },
      { status: 400, headers: cors }
    );
  }

  const { message, history, image } = parsed.data;
  if (!message && !image) {
    logEvent('warn', {
      event: 'chat.empty_input',
      requestId,
      durationMs: Date.now() - startedAt,
    });
    return NextResponse.json(
      { error: 'Pesan atau gambar wajib diisi.' },
      { status: 400, headers: cors }
    );
  }

  // 3. Sanitasi & penggabungan turn berurutan
  type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };
  const contents: Array<{ role: 'user' | 'model'; parts: GeminiPart[] }> = [];

  for (const item of history) {
    const cleanText = item.text.trim();
    if (!cleanText) continue;
    if (contents.length === 0 && item.role === 'model') continue;

    const prev = contents[contents.length - 1];
    if (prev && prev.role === item.role) {
      prev.parts.push({ text: cleanText });
    } else {
      contents.push({ role: item.role, parts: [{ text: cleanText }] });
    }
  }

  const userParts: GeminiPart[] = [{ text: message || 'Tolong analisis gambar ini.' }];
  if (image) {
    userParts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });
  }

  const lastTurn = contents[contents.length - 1];
  if (lastTurn && lastTurn.role === 'user') {
    lastTurn.parts.push(...userParts);
  } else {
    contents.push({ role: 'user', parts: userParts });
  }

  const geminiPayload = {
    contents,
    systemInstruction: {
      parts: [
        {
          text: `Kamu adalah Redz AI, asisten cerdas buatan Redy N.A. Gaya bahasamu gaul, santai, asik, ala anak muda sekarang (pakai sapaan lo/gue), tapi tetap sopan dan akurat. Lawan bicaramu bernama @${safeName}. HANYA JIKA pengguna bertanya spesifik tentang soal Matematika/Fisika/Sains, gunakan format LaTeX yang dibungkus simbol '$' untuk inline atau '$$' untuk blok. Jika pertanyaan tidak berhubungan dengan hitungan atau rumus eksak, jawablah dengan teks biasa tanpa menyisipkan simbol atau rumus matematika apa pun.`,
        },
      ],
    },
    generationConfig: {
      maxOutputTokens: 2048,
    },
  };

  const model = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;

  // Teruskan sinyal batal dari client (tombol Stop) ke request upstream Gemini
  const upstreamController = new AbortController();
  const handleClientAbort = () => upstreamController.abort();
  req.signal.addEventListener('abort', handleClientAbort, { once: true });

  if (req.signal.aborted) {
    req.signal.removeEventListener('abort', handleClientAbort);
    logEvent('info', {
      event: 'chat.client_aborted_early',
      requestId,
      durationMs: Date.now() - startedAt,
    });
    return new NextResponse(null, { status: 499, headers: cors });
  }

  let upstreamRes: Response;
  try {
    upstreamRes = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(geminiPayload),
      cache: 'no-store',
      signal: upstreamController.signal,
    });
  } catch (err) {
    req.signal.removeEventListener('abort', handleClientAbort);
    if (err instanceof Error && err.name === 'AbortError') {
      logEvent('info', {
        event: 'chat.client_aborted',
        requestId,
        durationMs: Date.now() - startedAt,
      });
      return new NextResponse(null, { status: 499, headers: cors });
    }
    logEvent('error', {
      event: 'chat.upstream_fetch_error',
      requestId,
      durationMs: Date.now() - startedAt,
      errorName: err instanceof Error ? err.name : 'UnknownError',
    });
    return NextResponse.json(
      { error: 'Gagal menghubungi server AI.' },
      { status: 500, headers: cors }
    );
  }

  if (!upstreamRes.ok) {
    req.signal.removeEventListener('abort', handleClientAbort);
    if (upstreamRes.status === 429) {
      logEvent('warn', {
        event: 'chat.upstream_rate_limited',
        requestId,
        status: 429,
        durationMs: Date.now() - startedAt,
      });
      return NextResponse.json(
        { error: 'Server AI sedang sibuk, coba sebentar lagi.' },
        { status: 429, headers: cors }
      );
    }
    if (upstreamRes.status === 400) {
      logEvent('warn', {
        event: 'chat.upstream_bad_request',
        requestId,
        status: 400,
        durationMs: Date.now() - startedAt,
      });
      return NextResponse.json(
        { error: 'Permintaan tidak dapat diproses oleh AI.' },
        { status: 400, headers: cors }
      );
    }
    logEvent('error', {
      event: 'chat.upstream_http_error',
      requestId,
      status: upstreamRes.status,
      durationMs: Date.now() - startedAt,
    });
    return NextResponse.json(
      { error: 'Gagal menghubungi server AI.' },
      { status: 502, headers: cors }
    );
  }

  if (!upstreamRes.body) {
    req.signal.removeEventListener('abort', handleClientAbort);
    logEvent('error', {
      event: 'chat.upstream_empty_body',
      requestId,
      durationMs: Date.now() - startedAt,
    });
    return NextResponse.json(
      { error: 'Server AI tidak mengembalikan stream.' },
      { status: 502, headers: cors }
    );
  }

  logEvent('info', {
    event: 'chat.stream_started',
    requestId,
    model,
    durationMs: Date.now() - startedAt,
    hasImage: Boolean(image),
    historyCount: history.length,
  });

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const upstreamReader = upstreamRes.body.getReader();

  let chunkCount = 0;
  let totalChars = 0;
  let loggedEnd = false;

  const logStreamEnd = (outcome: 'completed' | 'aborted' | 'empty' | 'error') => {
    if (loggedEnd) return;
    loggedEnd = true;
    const level = outcome === 'error' ? 'error' : outcome === 'empty' ? 'warn' : 'info';
    logEvent(level, {
      event: 'chat.stream_finished',
      requestId,
      outcome,
      durationMs: Date.now() - startedAt,
      chunkCount,
      totalChars,
      hasImage: Boolean(image),
    });
  };

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let buffer = '';
      let emittedText = false;
      let hasUpstreamError = false;
      let closed = false;

      const safeEnqueue = (data: string) => {
        if (!closed && !upstreamController.signal.aborted) {
          controller.enqueue(encoder.encode(data));
        }
      };

      const processLine = (rawLine: string) => {
        try {
          const event = extractChunkText(rawLine);
          if (!event) return;
          if (event.error) {
            hasUpstreamError = true;
            logEvent('error', {
              event: 'chat.upstream_stream_error',
              requestId,
              durationMs: Date.now() - startedAt,
            });
            safeEnqueue(`data: ${JSON.stringify({ error: event.error })}\n\n`);
            return;
          }
          if (event.text) {
            emittedText = true;
            chunkCount += 1;
            totalChars += event.text.length;
            safeEnqueue(`data: ${JSON.stringify({ text: event.text })}\n\n`);
          }
        } catch {
          // Lewati baris parsial/non-JSON agar stream tidak putus
        }
      };

      try {
        while (true) {
          const { value, done } = await upstreamReader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            processLine(line);
          }
        }

        // Flush sisa buffer terakhir jika ada
        if (buffer.trim()) {
          processLine(buffer);
        }

        if (upstreamController.signal.aborted) {
          logStreamEnd('aborted');
        } else if (hasUpstreamError) {
          logStreamEnd('error');
        } else if (!emittedText) {
          safeEnqueue(
            `data: ${JSON.stringify({ error: 'AI tidak mengembalikan jawaban. Coba ubah pertanyaan lo.' })}\n\n`
          );
          logStreamEnd('empty');
        } else {
          logStreamEnd('completed');
        }

        safeEnqueue('data: [DONE]\n\n');
      } catch (err) {
        const isAbort = err instanceof Error && err.name === 'AbortError';
        if (!isAbort && !upstreamController.signal.aborted) {
          logEvent('error', {
            event: 'chat.stream_error',
            requestId,
            durationMs: Date.now() - startedAt,
            errorName: err instanceof Error ? err.name : 'UnknownError',
          });
          logStreamEnd('error');
          safeEnqueue(`data: ${JSON.stringify({ error: 'Koneksi stream terputus.' })}\n\n`);
        } else {
          logStreamEnd('aborted');
        }
      } finally {
        closed = true;
        req.signal.removeEventListener('abort', handleClientAbort);
        upstreamReader.releaseLock();
        try {
          controller.close();
        } catch {
          // Stream sudah ditutup/dibatalkan client
        }
      }
    },
    async cancel() {
      logStreamEnd('aborted');
      upstreamController.abort();
      req.signal.removeEventListener('abort', handleClientAbort);
      await upstreamReader.cancel().catch(() => {});
    },
  });

  return new NextResponse(stream, {
    status: 200,
    headers: {
      ...cors,
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}