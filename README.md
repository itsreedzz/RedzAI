<div align="center">

<img src="public/RedzAI.png" alt="RedzAI Logo" width="88" height="88" />

# RedzAI

**Multimodal AI chatbot web app (PWA) built with Next.js, TypeScript, Firebase, and Google Gemini API.**

*Featuring real-time SSE streaming, LaTeX math rendering, image analysis, cloud-synced chat history, installable PWA UX, structured observability, and a hardened Vercel serverless backend.*

<p>
  <a href="https://redzai.vercel.app">
    <img src="https://img.shields.io/badge/Live_Demo-redzai.vercel.app-FF3B3B?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo" />
  </a>
  <a href="https://github.com/itsreedzz/RedzAI/tree/v1-html">
    <img src="https://img.shields.io/badge/Legacy_V1-v1--html_branch-111111?style=for-the-badge&logo=github&logoColor=FF3B3B" alt="Legacy V1 Branch" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/Next.js-111111?style=for-the-badge&logo=nextdotjs&logoColor=FF3B3B" alt="Next.js" />
  <img src="https://img.shields.io/badge/React-111111?style=for-the-badge&logo=react&logoColor=FF3B3B" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-111111?style=for-the-badge&logo=typescript&logoColor=FF3B3B" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-111111?style=for-the-badge&logo=tailwindcss&logoColor=FF3B3B" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Firebase-111111?style=for-the-badge&logo=firebase&logoColor=FF3B3B" alt="Firebase" />
  <img src="https://img.shields.io/badge/Gemini_API-111111?style=for-the-badge&logo=googlegemini&logoColor=FF3B3B" alt="Gemini API" />
  <img src="https://img.shields.io/badge/KaTeX-FF3B3B?style=for-the-badge&labelColor=111111" alt="KaTeX" />
  <img src="https://img.shields.io/badge/PWA-111111?style=for-the-badge&logo=pwa&logoColor=FF3B3B" alt="PWA" />
</p>

[Features](#features) · [Architecture](#architecture--security) · [Project Structure](#project-structure) · [Getting Started](#getting-started) · [Deployment](#deployment-vercel)

</div>

---

## Overview

**RedzAI v2.0** is an upgraded full-stack migration from the original HTML/JavaScript prototype (archived in the [`v1-html`](https://github.com/itsreedzz/RedzAI/tree/v1-html) branch) into a modern **Next.js App Router** application. It combines a sleek black-and-red monochrome aesthetic, real-time AI streaming, installable PWA support, production observability, and multi-layered API security.

> **Live App:** [https://redzai.vercel.app](https://redzai.vercel.app)

---

## Features

### Multimodal Chat & Real-Time Streaming
- **SSE Streaming & Stop Control:** Streams Gemini responses token-by-token via `streamGenerateContent?alt=sse` (`text/event-stream`) with a **Stop** button (`AbortController`) that cancels upstream requests while preserving partial output in Firestore.
- **Image Analysis:** Upload `JPG`, `PNG`, or `WebP` images via file picker, full-screen **drag-and-drop**, or direct clipboard **paste (`Ctrl+V`)** with client-side image compression before sending.
- **Markdown & LaTeX Math:** Clean formatting for prose, tables, syntax-highlighted code blocks, and mathematical expressions powered by **KaTeX**.
- **Prompt Starters:** Quick-start cards on the welcome screen (clean symbolic math preview while sending structured LaTeX to Gemini).
- **Conversation Controls:** Edit and resend user prompts, regenerate the latest AI response, and start fresh threads anytime.

### Authentication & Cloud Sync
- **Firebase Authentication:** Supports Email/Password (with password reset) and **Google Sign-In**. Anonymous sessions are automatically rejected.
- **Cloud Firestore History:** Real-time per-user conversation storage under `users/{userId}/conversations`.
- **Sidebar Management:** Auto-generated chat titles, date grouping, search filtering, manual rename, and conversation deletion.

### Modern UI/UX & Installable PWA
- **Black-and-Red Dark Theme:** Custom monochrome palette (`#0a0a0c` background with `#ff3b3b` accents) paired with `Inter` and `JetBrains Mono` typography.
- **Sticky Glassmorphism Header:** Frosted translucent top navigation bar (`backdrop-blur-xl`) that blurs scrolling conversation content underneath.
- **Mobile-First Layout:** Safe-area inset support (`viewportFit: 'cover'`), auto-resizing composer (4,000-character limit), and 16px mobile input sizing to prevent iOS Safari auto-zoom.
- **Native Next.js PWA:** Web app manifest (`/manifest.webmanifest`), multi-size & Android `maskable` icons, iOS `apple-icon.png` (`appleWebApp` metadata), production-only Service Worker (`public/sw.js` with Network-First navigation and Cache-First static assets), and a branded `/offline` fallback screen.

### Observability & Reliability
- **Structured JSON Logging & Request Tracing:** `src/lib/logger.ts` emits single-line JSON logs (`timestamp`, `level`, `service`, `event`, `requestId`, `durationMs`) and propagates `X-Request-Id` across API responses without logging tokens, credentials, emails, prompt text, or image data.
- **Health Check Endpoint:** `GET /api/health` returns readiness status (`200 ok` / `503 degraded`) with `Cache-Control: no-store` and `X-Request-Id` without exposing environment variable names or values.
- **Error Boundaries:** Custom `src/app/error.tsx` and `src/app/global-error.tsx` catch unexpected UI crashes with a reference `digest` and retry action.
- **Analytics & Web Vitals:** Integrated `@vercel/analytics` and `@vercel/speed-insights` for real-time traffic and Core Web Vitals monitoring.

---

## Architecture & Security

RedzAI keeps all sensitive credentials on the server and verifies every chat request before calling the Gemini API.

```text
Client (Next.js / Browser / Installed PWA)
  │  1. Sign in via Firebase Auth (Google / Email)
  │  2. Attach Firebase ID Token (Authorization: Bearer <token>)
  │  3. Service Worker caches static shell/icons & bypasses /api/*
  ▼
Vercel Serverless Function (POST /api/chat)
  │  4. Attach/propagate X-Request-Id & log structured request metadata
  │  5. Enforce CORS allowed origin & validate payload with Zod
  │  6. Verify ID token via FIREBASE_VERIFY_KEY (Identity Toolkit API)
  │  7. Stream response from Google Gemini API (x-goog-api-key header)
  ▼
Cloud Firestore (users/{userId}/conversations)
     8. Strict Firestore Security Rules isolate each user's chat history

Monitoring: GET /api/health · Vercel Logs (JSON) · Vercel Analytics & Speed Insights
```

- **No exposed Gemini key:** `GEMINI_API_KEY` and `FIREBASE_VERIFY_KEY` remain strictly server-side (`Secret` on Vercel).
- **Scoped browser config:** `NEXT_PUBLIC_FIREBASE_*` keys are restricted via **Authorized domains** and Google Cloud **Website restrictions**.
- **Security & SW headers:** Configured directly in `next.config.ts` (including `Cache-Control: no-cache, no-store, must-revalidate` for `/sw.js`).
- **Privacy-safe logs:** Prompts, chat histories, images, emails, and bearer tokens are never written to server logs.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js (App Router), React, TypeScript |
| **Styling & Icons** | Tailwind CSS (`@tailwindcss/postcss`), Lucide React |
| **Typography** | `next/font/google` (`Inter` & `JetBrains Mono`) |
| **Math & Markdown** | KaTeX (`katex/dist/katex.min.css`), custom `MarkdownRenderer` |
| **AI & Validation** | Google Gemini API (SSE streaming, default: `gemini-3-flash-preview`), Zod |
| **Auth & Database** | Firebase Authentication & Cloud Firestore |
| **PWA** | Native Next.js Manifest, Maskable/Apple Icons, Service Worker (`public/sw.js`) |
| **Observability** | Structured JSON Logger, `/api/health`, Vercel Analytics & Speed Insights |
| **Hosting & Backend** | Vercel Serverless Functions (`/api/chat`, `/api/health`) |

---

## Project Structure

```text
RedzAI/
├── public/
│   ├── RedzAI.png               # Primary app logo
│   ├── icon-192.png             # PWA icon (192x192)
│   ├── icon-512.png             # PWA icon (512x512)
│   ├── icon-maskable-512.png    # Android maskable PWA icon (512x512)
│   └── sw.js                    # Service Worker (Network-First + /offline fallback)
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── chat/route.ts    # SSE streaming endpoint (auth verify + Zod + Gemini API)
│   │   │   └── health/route.ts  # Readiness health check endpoint
│   │   ├── offline/
│   │   │   └── page.tsx         # Offline fallback screen
│   │   ├── apple-icon.png       # iOS Add to Home Screen icon (180x180)
│   │   ├── error.tsx            # Route-level error boundary
│   │   ├── global-error.tsx     # Root global error boundary
│   │   ├── favicon.ico
│   │   ├── globals.css          # Tailwind CSS & custom styles
│   │   ├── layout.tsx           # Root layout, fonts, KaTeX, SW, Analytics & Speed Insights
│   │   ├── manifest.ts          # Native Next.js Web App Manifest
│   │   └── page.tsx             # Entry page
│   ├── components/
│   │   ├── AuthModal.tsx        # Email/Password, reset password & Google Sign-In modal
│   │   ├── ChatWorkspace.tsx    # Core workspace, SSE streaming, stop control, Firestore sync
│   │   ├── Composer.tsx         # Auto-resizing input, Stop button, image upload/paste
│   │   ├── MarkdownRenderer.tsx # Markdown, code block & KaTeX math renderer
│   │   ├── MessageBubble.tsx    # Chat bubbles, edit/resend & regenerate actions
│   │   ├── Sidebar.tsx          # Conversation list, search, rename, delete & logout
│   │   └── SwRegister.tsx       # Production-only Service Worker registration
│   ├── lib/
│   │   ├── firebase.ts          # Firebase client initialization
│   │   ├── history.ts           # ID generator & smart chat title helper
│   │   ├── image.ts             # Client-side image compression & validation
│   │   └── logger.ts            # Structured JSON logger & X-Request-Id helper
│   └── types/
│       └── chat.ts              # Shared TypeScript interfaces
├── eslint.config.mjs            # ESLint flat config
├── next.config.ts               # Next.js config, security headers & /sw.js cache rules
├── postcss.config.mjs           # Tailwind PostCSS config
├── package.json
└── tsconfig.json
```

---

## Getting Started

### Prerequisites
- **Node.js** (LTS recommended) and `npm`
- A **Firebase** project with **Authentication** (Email/Password & Google) and **Cloud Firestore** enabled
- A **Google Gemini API key** from Google AI Studio
- A **GCP API key** restricted to **Identity Toolkit API** for server-side token verification (`FIREBASE_VERIFY_KEY`)

### Installation

```bash
# 1. Clone the repository
git clone [https://github.com/itsreedzz/RedzAI.git](https://github.com/itsreedzz/RedzAI.git)
cd RedzAI

# 2. Install dependencies
npm install
```

### Environment Variables

Create a `.env.local` file in the project root (never commit this file):

```env
# Server-side secrets (never prefix with NEXT_PUBLIC_)
GEMINI_API_KEY=your_gemini_api_key
FIREBASE_VERIFY_KEY=your_gcp_identity_toolkit_api_key

# Optional server configuration
GEMINI_MODEL=gemini-3-flash-preview
# EXTRA_ALLOWED_ORIGIN=[https://your-preview-url.vercel.app](https://your-preview-url.vercel.app)

# Firebase client configuration
NEXT_PUBLIC_FIREBASE_API_KEY=your_firebase_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
```

### Development & Verification

```bash
# Run local development server (http://localhost:3000)
npm run dev

# Run ESLint checks
npm run lint

# Build for production
npm run build

# Run production build locally (required to test Service Worker & /offline fallback)
npm run start
```

---

## Deployment (Vercel)

1. Import the `RedzAI` repository into **Vercel** with Framework Preset **`Next.js`** (Root Directory left empty, since `package.json` lives at the repo root).
2. Add the environment variables under **Settings → Environment Variables** for **Production**:
   | Type | Variables |
   | :--- | :--- |
   | **`Secret`** | `GEMINI_API_KEY`, `FIREBASE_VERIFY_KEY` |
   | **`Config`** | `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`, `GEMINI_MODEL` *(optional)*, `EXTRA_ALLOWED_ORIGIN` *(optional)* |
3. Ensure your Vercel domain (`*.vercel.app`) and `*.firebaseapp.com` are registered in:
   - **Firebase Console → Authentication → Settings → Authorized domains**
   - **Google Cloud Console → Credentials → Browser API Key → Website restrictions**
4. Enable **Analytics** and **Speed Insights** from the respective tabs in your Vercel project dashboard.
5. Deploy (or **Redeploy** without build cache after changing any `NEXT_PUBLIC_*` variable), then verify `https://redzai.vercel.app/api/health` returns `200 OK` with `"status": "ok"`.

---

## Author

Built and maintained by **Redz** ([@itsreedzz](https://github.com/itsreedzz)) — exploring full-stack web apps, AI integrations, and data science.
