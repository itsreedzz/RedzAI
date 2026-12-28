<div align="center">

<img src="RedzAI/RedzAI.png" alt="RedzAI Logo" width="96" height="96" />

# RedzAI

**Casual, multimodal AI chatbot web app powered by the Gemini API — featuring image analysis, LaTeX math rendering, cloud chat history, and a hardened Vercel serverless backend.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-redzai.vercel.app-FF3B3B?style=for-the-badge&logo=vercel&logoColor=white)](https://redzai.vercel.app)

![HTML5](https://img.shields.io/badge/HTML5-111111?style=for-the-badge&logo=html5&logoColor=FF3B3B)
![JavaScript](https://img.shields.io/badge/JavaScript-111111?style=for-the-badge&logo=javascript&logoColor=FF3B3B)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-111111?style=for-the-badge&logo=tailwindcss&logoColor=FF3B3B)
![Gemini API](https://img.shields.io/badge/Gemini_API-111111?style=for-the-badge&logo=googlegemini&logoColor=FF3B3B)
![Firebase](https://img.shields.io/badge/Firebase-111111?style=for-the-badge&logo=firebase&logoColor=FF3B3B)
![Vercel](https://img.shields.io/badge/Vercel-111111?style=for-the-badge&logo=vercel&logoColor=FF3B3B)
![MathJax](https://img.shields.io/badge/MathJax-v3-111111?style=for-the-badge)

</div>

---

## ✨ Features

- **Conversational AI Persona:** Built on the Gemini API (`gemini-3-flash-preview` by default) with a friendly, casual Indonesian tone (*lo/gue*) locked server-side.
- **Multimodal Image Analysis:** Upload `JPG`, `PNG`, or `WebP` images (up to 5 MB). Images are compressed client-side to JPEG (`max-width: 800px`) via HTML Canvas before being sent to the API.
- **LaTeX Math & Markdown Rendering:** Automatically typesets inline (`$...$`) and block (`$$...$$`) equations with **MathJax v3**, alongside headings, bold text, lists, and code blocks.
- **User Accounts & Cloud History:** Email/Password authentication powered by **Firebase Auth** (minimum 8-character password). Conversations are synced per user in **Cloud Firestore**, with support for creating, switching, and deleting chats. *(Uploaded images are analyzed in real time and not stored as base64 in Firestore to stay under the 1 MiB document limit.)*
- **Responsive UI:** Built with Tailwind CSS and a mobile-friendly glass sidebar with viewport safe-area handling (`100dvh`).

---

## 🛡️ Security Architecture

RedzAI routes all AI traffic through a Vercel Serverless Function (`/api/chat`) instead of calling Gemini directly from the browser:

- **Server-Side API Key:** `GEMINI_API_KEY` stays strictly in Vercel Environment Variables and is sent via the `x-goog-api-key` header.
- **Token-Authenticated Endpoint:** Every `POST /api/chat` request must carry a valid **Firebase ID Token** (`Authorization: Bearer <token>`), verified server-side against Firebase Identity Toolkit using `FIREBASE_VERIFY_KEY`. Unauthenticated requests return `401`; disabled or anonymous accounts return `403`.
- **Origin & CORS Restriction:** Only allows requests from `https://redzai.vercel.app` (plus an optional `EXTRA_ALLOWED_ORIGIN` env var).
- **Strict Payload Validation:** Enforces message length limits (4,000 chars), conversation history caps (last 20 turns with alternating-role sanitization), allowed image MIME types, base64 size bounds, and `maxOutputTokens: 2048`.
- **Server-Locked System Prompt:** System instructions live exclusively in `api/chat.js` so clients cannot override the assistant's instructions.
- **Isolated Firestore Rules:** Conversations are stored at `users/{userId}/conversations` with rules restricting read/write access strictly to `request.auth.uid == userId`.
- **XSS Hardening:** User inputs and sidebar titles use `textContent`, Markdown rendering escapes HTML before formatting and preserves code blocks, and preview image URLs are validated against allowed data URL MIME types.
- **Security Headers (`vercel.json`):** Adds `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.

---

## 🧰 Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | HTML5, Vanilla JavaScript (ES Modules), Tailwind CSS (CDN), Font Awesome 6, Google Fonts (`Inter`) |
| **Math & Formatting** | MathJax v3, custom XSS-safe Markdown parser |
| **Backend** | Vercel Serverless Function (`Node.js` — `api/chat.js`) |
| **AI Model** | Google Gemini API (`gemini-3-flash-preview`, configurable via `GEMINI_MODEL`) |
| **Auth & Database** | Firebase Authentication (Email/Password) & Cloud Firestore (JS SDK v11.6.1) |
| **Hosting** | Vercel |

---

## 📂 Project Structure

```text
RedzAI/
├── RedzAI/
│   ├── api/
│   │   └── chat.js          # Vercel serverless proxy, auth verification & Gemini integration
│   ├── index.html           # Single-file frontend UI, Firebase integration & chat client
│   └── RedzAI.png           # App logo & favicon
├── .gitignore
├── vercel.json              # HTTP security headers
└── README.md
```

---

## ⚙️ Environment Variables & Deployment

Deploy this repository on **Vercel** with the following environment variables configured under **Settings → Environment Variables**:

| Variable | Required | Description |
| :--- | :---: | :--- |
| `GEMINI_API_KEY` | Yes | Gemini API key (Google AI Studio) used exclusively by `api/chat.js` |
| `FIREBASE_VERIFY_KEY` | Yes | Dedicated GCP API key restricted to **Identity Toolkit API** only (`Application restrictions: None`) for server-side token verification |
| `GEMINI_MODEL` | No | Overrides default model (`gemini-3-flash-preview`) |
| `EXTRA_ALLOWED_ORIGIN` | No | Additional allowed CORS origin (e.g., for local/staging testing) |

### Firebase Setup

1. Enable **Email/Password** under **Authentication → Sign-in method** (keep **Anonymous** disabled and **Email link** off).
2. Add your production domain (`redzai.vercel.app`) to **Authentication → Settings → Authorized domains**.
3. Apply the following **Firestore Security Rules**:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

4. In **Google Cloud Console → APIs & Services → Credentials**, restrict the client-side Firebase Web API key in `index.html`:
   - **Application restrictions → Websites:** `https://redzai.vercel.app/*`
   - **API restrictions:** `Identity Toolkit API`, `Token Service API`, `Cloud Firestore API`, and `Firebase Installations API` only.

> **Note:** Check **Vercel → Settings → General → Root Directory**. If it is set to `RedzAI`, place `vercel.json` inside `RedzAI/` so Vercel applies the security headers.

---

## 🗺️ Planned Improvements

- [ ] Add distributed rate limiting (Vercel Firewall rules or Upstash Redis) on `/api/chat`
- [ ] Move from REST ID-token verification to Firebase Admin SDK if traffic scales
- [ ] Persist uploaded images safely with Firebase Storage + per-user access rules
- [ ] Add streaming responses for faster perceived replies

---

<div align="center">

Built by **Redy N.A** ([@itsreedzz](https://github.com/itsreedzz)) · [Live App](https://redzai.vercel.app)

</div>
