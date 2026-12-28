import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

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

function buildCorsHeaders(origin: string | null): HeadersInit {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
  if (origin && getAllowedOrigins().has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Vary'] = 'Origin';
  }
  return headers;
}

export async function OPTIONS(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (origin && !getAllowedOrigins().has(origin)) {
    return NextResponse.json({ error: 'Origin tidak diizinkan.' }, { status: 403 });
  }
  return new NextResponse(null, { status: 204, headers: buildCorsHeaders(origin) });
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin');
  const cors = buildCorsHeaders(origin);

  if (origin && !getAllowedOrigins().has(origin)) {
    return NextResponse.json({ error: 'Origin tidak diizinkan.' }, { status: 403, headers: cors });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const verifyKey = process.env.FIREBASE_VERIFY_KEY;
  if (!apiKey || !verifyKey) {
    console.error('Missing GEMINI_API_KEY or FIREBASE_VERIFY_KEY');
    return NextResponse.json(
      { error: 'Konfigurasi server belum lengkap.' },
      { status: 500, headers: cors }
    );
  }

  // 1. Verifikasi Firebase ID Token
  const authHeader = req.headers.get('authorization') ?? '';
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!idToken) {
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
      return NextResponse.json(
        { error: 'Sesi login tidak valid atau sudah berakhir.' },
        { status: 401, headers: cors }
      );
    }

    const verifyData = await verifyRes.json();
    const user = verifyData.users?.[0];
    if (!user || user.disabled || !user.email) {
      return NextResponse.json(
        { error: 'Gunakan akun terdaftar yang aktif untuk memakai chat.' },
        { status: 403, headers: cors }
      );
    }

    const rawName: string = user.displayName || user.email.split('@')[0] || 'Sobat';
    safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 30) || 'Sobat';
  } catch (err) {
    console.error('Auth verify error:', err);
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
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400, headers: cors });
  }

  const parsed = requestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Payload tidak valid atau melebihi batas ukuran.' },
      { status: 400, headers: cors }
    );
  }

  const { message, history, image } = parsed.data;
  if (!message && !image) {
    return NextResponse.json(
      { error: 'Pesan atau gambar wajib diisi.' },
      { status: 400, headers: cors }
    );
  }

  // 3. Sanitasi & penggabungan turn berurutan agar role selalu bergantian rapi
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
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(geminiPayload),
      cache: 'no-store',
    });

    if (response.status === 429) {
      return NextResponse.json(
        { error: 'Server AI sedang sibuk, coba sebentar lagi.' },
        { status: 429, headers: cors }
      );
    }
    if (response.status === 400) {
      return NextResponse.json(
        { error: 'Permintaan tidak dapat diproses oleh AI.' },
        { status: 400, headers: cors }
      );
    }
    if (!response.ok) {
      throw new Error(`HTTP error dari Gemini: ${response.status}`);
    }

    const data = await response.json();
    const text: string | undefined = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      return NextResponse.json(
        { error: 'AI tidak mengembalikan jawaban. Coba ubah pertanyaan lo.' },
        { status: 502, headers: cors }
      );
    }

    return NextResponse.json({ text }, { status: 200, headers: cors });
  } catch (error) {
    console.error('Backend Error:', error);
    return NextResponse.json(
      { error: 'Gagal menghubungi server AI.' },
      { status: 500, headers: cors }
    );
  }
}