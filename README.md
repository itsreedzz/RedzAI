<div align="center">

<img src="public/RedzAI.png" alt="RedzAI Logo" width="88" height="88" />

# RedzAI

**Multimodal AI chatbot web app built with Next.js, TypeScript, Firebase, and Google Gemini API.**

*Featuring LaTeX math rendering, image analysis, cloud-synced chat history, mobile-first glassmorphism UI, and a hardened Vercel serverless backend.*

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
</p>

[Features](#-features) · [Architecture](#-architecture--security) · [Project Structure](#-project-structure) · [Getting Started](#-getting-started) · [Deployment](#-deployment-vercel)

</div>

---

## Overview

**RedzAI v2.0** is an upgraded full-stack migration from the original HTML/JavaScript prototype (archived in the [`v1-html`](https://github.com/itsreedzz/RedzAI/tree/v1-html) branch) into a modern **Next.js App Router** application. It is designed with a sleek black-and-red monochrome aesthetic, fast mobile responsiveness, and multi-layered API security.

> **Live App:** [https://redzai.vercel.app](https://redzai.vercel.app)

---

## Features

### Multimodal Chat & AI Tools
- **Image Analysis:** Upload `JPG`, `PNG`, or `WebP` images via file picker, full-screen **drag-and-drop**, or direct clipboard **paste (`Ctrl+V`)** with client-side image compression before sending.
- **Markdown & LaTeX Math:** Clean formatting for prose, tables, code blocks, and mathematical expressions powered by **KaTeX**.
- **Prompt Starters:** Quick-start cards on the welcome screen (clean symbolic math preview while sending structured LaTeX to Gemini).
- **Conversation Controls:** Edit and resend user prompts, regenerate the latest AI response, and start fresh threads anytime.

### Authentication & Cloud Sync
- **Firebase Authentication:** Supports Email/Password (with password reset) and **Google Sign-In**. Anonymous sessions are automatically rejected.
- **Cloud Firestore History:** Real-time per-user conversation storage under `users/{userId}/conversations`.
- **Sidebar Management:** Auto-generated chat titles, search filtering, manual rename, and conversation deletion.

### Modern UI/UX
- **Black-and-Red Dark Theme:** Custom monochrome palette (`#0a0a0c` background with `#ff3b3b` accents) paired with `Inter` and `JetBrains Mono` typography.
- **Sticky Glassmorphism Header:** Frosted translucent top navigation bar (`backdrop-blur-xl`) that blurs scrolling conversation content underneath.
- **Mobile-First Layout:** Compact 2×2 starter grid on small screens, safe-area inset support (`viewportFit: 'cover'`), auto-resizing composer (4,000-character limit), and 16px mobile input sizing to prevent iOS Safari auto-zoom.

---

## Architecture & Security

RedzAI keeps all sensitive credentials on the server and verifies every chat request before calling the Gemini API.

```text
Client (Next.js / Browser)
  │  1. Sign in via Firebase Auth (Google / Email)
  │  2. Attach Firebase ID Token (Authorization: Bearer <token>)
  ▼
Vercel Serverless Function (POST /api/chat)
  │  3. Enforce CORS allowed origin & validate request payload
  │  4. Verify ID token via FIREBASE_VERIFY_KEY (Identity Toolkit API)
  │  5. Call Google Gemini API using server-only GEMINI_API_KEY
  ▼
Cloud Firestore (users/{userId}/conversations)
     6. Strict Firestore Security Rules isolate each user's chat history
```

- **No exposed Gemini key:** `GEMINI_API_KEY` and `FIREBASE_VERIFY_KEY` remain strictly server-side (`Secret` on Vercel).
- **Scoped browser config:** `NEXT_PUBLIC_FIREBASE_*` keys are restricted via **Authorized domains** and Google Cloud **Website restrictions**.
- **Security headers:** Configured directly in `next.config.ts`.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js (App Router), React, TypeScript |
| **Styling & Icons** | Tailwind CSS (`@tailwindcss/postcss`), Lucide React |
| **Typography** | `next/font/google` (`Inter` & `JetBrains Mono`) |
| **Math & Markdown** | KaTeX (`katex/dist/katex.min.css`), custom `MarkdownRenderer` |
| **AI Model** | Google Gemini API (default: `gemini-3-flash-preview`) |
| **Auth & Database** | Firebase Authentication & Cloud Firestore |
| **Hosting & Backend** | Vercel Serverless Functions (`/api/chat`) |

---

## Project Structure

```text
RedzAI/
├── public/
│   └── RedzAI.png               # App logo & icon
├── src/
│   ├── app/
│   │   ├── api/chat/
│   │   │   └── route.ts         # Serverless endpoint (token verification + Gemini API)
│   │   ├── favicon.ico
│   │   ├── globals.css          # Tailwind CSS & custom styles
│   │   ├── layout.tsx           # Root layout, fonts, KaTeX CSS, metadata & viewport
│   │   └── page.tsx             # Entry page
│   ├── components/
│   │   ├── AuthModal.tsx        # Email/Password, reset password & Google Sign-In modal
│   │   ├── ChatWorkspace.tsx    # Core workspace, Firestore sync, drag-and-drop, header
│   │   ├── Composer.tsx         # Auto-resizing input, image upload/paste & counter
│   │   ├── MarkdownRenderer.tsx # Markdown, code block & KaTeX math renderer
│   │   ├── MessageBubble.tsx    # Chat bubbles, edit/resend & regenerate actions
│   │   └── Sidebar.tsx          # Conversation list, search, rename, delete & logout
│   ├── lib/
│   │   ├── firebase.ts          # Firebase client initialization
│   │   ├── history.ts           # ID generator & smart chat title helper
│   │   └── image.ts             # Client-side image compression & validation
│   └── types/
│       └── chat.ts              # Shared TypeScript interfaces
├── eslint.config.mjs            # ESLint flat config
├── next.config.ts               # Next.js config & security headers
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
4. Deploy (or **Redeploy** without build cache after changing any `NEXT_PUBLIC_*` variable).

---

## Author

Built and maintained by **Redz** ([@itsreedzz](https://github.com/itsreedzz)) — exploring full-stack web apps, AI integrations, and data science.
