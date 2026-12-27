const ALLOWED_ORIGINS = [
    'https://redzai.vercel.app',
    ...(process.env.EXTRA_ALLOWED_ORIGIN ? [process.env.EXTRA_ALLOWED_ORIGIN] : [])
];
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_MESSAGE_LENGTH = 4000;
const MAX_HISTORY_ITEMS = 20;
const MAX_IMAGE_BASE64_LENGTH = 1_500_000; // ~1.1 MB biner

module.exports = async function handler(req, res) {
    const origin = req.headers.origin;
    if (origin && !ALLOWED_ORIGINS.includes(origin)) {
        return res.status(403).json({ error: 'Origin tidak diizinkan.' });
    }
    if (origin) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') return res.status(204).end();
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const apiKey = process.env.GEMINI_API_KEY;
    const verifyKey = process.env.FIREBASE_VERIFY_KEY;
    if (!apiKey || !verifyKey) {
        console.error('Missing GEMINI_API_KEY or FIREBASE_VERIFY_KEY');
        return res.status(500).json({ error: 'Konfigurasi server belum lengkap.' });
    }

    // 1. Verifikasi Firebase ID Token (tolak user tanpa login / anonymous)
    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!idToken) {
        return res.status(401).json({ error: 'Silakan login terlebih dahulu.' });
    }

    let verifiedUser;
    try {
        const verifyRes = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${verifyKey}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ idToken })
            }
        );
        if (!verifyRes.ok) {
            return res.status(401).json({ error: 'Sesi login tidak valid.' });
        }
        const verifyData = await verifyRes.json();
        verifiedUser = verifyData.users?.[0];
        if (!verifiedUser || !verifiedUser.email) {
            return res.status(403).json({ error: 'Gunakan akun terdaftar untuk memakai chat.' });
        }
    } catch (err) {
        console.error('Auth verify error:', err);
        return res.status(500).json({ error: 'Gagal memverifikasi sesi.' });
    }

    // 2. Parsing & validasi payload
    let body = req.body;
    if (typeof body === 'string') {
        try { body = JSON.parse(body); } catch {
            return res.status(400).json({ error: 'Format JSON tidak valid.' });
        }
    }
    if (!body || typeof body !== 'object') {
        return res.status(400).json({ error: 'Payload tidak valid.' });
    }

    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const image = body.image || null;

    if (!message && !image) {
        return res.status(400).json({ error: 'Pesan atau gambar wajib diisi.' });
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
        return res.status(400).json({ error: `Pesan maksimal ${MAX_MESSAGE_LENGTH} karakter.` });
    }

    const userParts = [{ text: message || 'Tolong analisis gambar ini.' }];
    if (image) {
        if (
            typeof image.mimeType !== 'string' ||
            !ALLOWED_MIME_TYPES.has(image.mimeType) ||
            typeof image.data !== 'string' ||
            image.data.length > MAX_IMAGE_BASE64_LENGTH ||
            !/^[A-Za-z0-9+/=]+$/.test(image.data)
        ) {
            return res.status(400).json({ error: 'Format atau ukuran gambar tidak valid.' });
        }
        userParts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });
    }

    // Batasi & sanitasi riwayat percakapan
    const rawHistory = Array.isArray(body.history) ? body.history.slice(-MAX_HISTORY_ITEMS) : [];
    const contents = rawHistory
        .filter(item =>
            item &&
            (item.role === 'user' || item.role === 'model') &&
            typeof item.text === 'string' &&
            item.text.trim().length > 0
        )
        .map(item => ({
            role: item.role,
            parts: [{ text: item.text.slice(0, MAX_MESSAGE_LENGTH) }]
        }));

    while (contents.length > 0 && contents[0].role === 'model') {
        contents.shift();
    }
    contents.push({ role: 'user', parts: userParts });

    // System prompt dikunci di server
    const rawName = verifiedUser.displayName || verifiedUser.email.split('@')[0] || 'Sobat';
    const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 30) || 'Sobat';

    const geminiPayload = {
        contents,
        systemInstruction: {
            parts: [{
                text: `Kamu adalah Redz AI, asisten cerdas buatan Redy N.A. Gaya bahasamu gaul, santai, asik, ala anak muda sekarang (pakai sapaan lo/gue), tapi tetap sopan. Lawan bicaramu bernama @${safeName}. HANYA JIKA pengguna bertanya spesifik tentang soal Matematika/Fisika/Sains, gunakan format LaTeX yang dibungkus simbol '$' untuk inline atau '$$' untuk blok. Jika pertanyaan tidak berhubungan dengan hitungan atau rumus eksak, jawablah dengan teks biasa tanpa menyisipkan simbol atau rumus matematika apa pun.`
            }]
        },
        generationConfig: {
            maxOutputTokens: 2048
        }
    };

    const model = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    try {
        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': apiKey
            },
            body: JSON.stringify(geminiPayload)
        });

        if (response.status === 429) {
            return res.status(429).json({ error: 'Server AI sedang sibuk, coba sebentar lagi.' });
        }
        if (response.status === 400) {
            return res.status(400).json({ error: 'Permintaan tidak dapat diproses oleh AI.' });
        }
        if (!response.ok) {
            throw new Error(`HTTP error dari Gemini: ${response.status}`);
        }

        const data = await response.json();
        return res.status(200).json(data);
    } catch (error) {
        console.error('Backend Error:', error);
        return res.status(500).json({ error: 'Gagal menghubungi server AI.' });
    }
};
