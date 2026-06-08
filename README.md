# Talk2Bot

Full-stack language-practice app: React (Vite) + Tailwind frontend, Express + MongoDB backend, OpenAI chat, browser speech APIs, word of the day, and a learning dashboard.

## Prerequisites

- Node.js 18+
- MongoDB running locally or a MongoDB Atlas connection string
- An [OpenAI API key](https://platform.openai.com/api-keys)

## Project layout

- `client/` — React (Vite) + Tailwind
- `server/` — Express API + Mongoose

## Setup

### 1. MongoDB

Start local MongoDB (example):

```bash
mongod --dbpath C:\data\db
```

Or use Atlas and copy your connection string.

### 2. Backend

```bash
cd server
npm install
copy .env.example .env
```

Edit `server\.env`: set `MONGODB_URI`, `JWT_SECRET`, and `OPENAI_API_KEY`.

Optional: seed sample daily words (covers multiple UTC dates):

```bash
npm run seed
```

Start the API:

```bash
npm run dev
```

API default: [http://localhost:5000](http://localhost:5000) — try [http://localhost:5000/api/health](http://localhost:5000/api/health).

### 3. Frontend

```bash
cd client
npm install
copy .env.example .env
npm run dev
```

App: [http://localhost:5173](http://localhost:5173). The dev server proxies `/api` to port 5000.

### 4. Production build (frontend)

```bash
cd client
npm run build
```

Serve the `client/dist` folder behind your host, or serve it from Express. If the API is on another origin, set `VITE_API_URL` before `npm run build` (see `client/.env.example`).

## Features

- Sign up / log in with JWT and bcrypt-hashed passwords
- **Speaking Practice Mode** — continuous voice conversation: mic → speech-to-text → AI tutor → auto spoken reply
- Pronunciation scoring, phonetic guidance, and correction (strict JSON from AI)
- Multilingual support: English, Hindi, French, Spanish, German (auto-detect + translate)
- OpenRouter with model fallback chain (10s timeout): Mistral → DeepSeek → Llama → auto
- Web Speech API: mic with permission/error handling; SpeechSynthesis for tutor voice
- Word of the day with localStorage daily rotation (never repeats same UTC day)
- Chat modes: casual; scenario (interview, travel, daily conversation)
- Dashboard: total chats, words learned, streak, 7-day message chart

## API overview

| Method | Path | Auth |
|--------|------|------|
| POST | `/api/auth/register` | No |
| POST | `/api/auth/login` | No |
| GET | `/api/auth/me` | Yes |
| GET/POST | `/api/chats` | Yes |
| GET/POST | `/api/chats/:chatId/messages` | Yes |
| DELETE | `/api/chats/:chatId` | Yes |
| GET | `/api/daily-word/today` | Yes |
| POST | `/api/daily-word/learn` | Yes |
| GET | `/api/dashboard/stats` | Yes |

## Notes

- Speech recognition works best in Chrome/Edge over **HTTPS** or **localhost**; allow microphone when prompted.
- Streaks use **UTC** calendar days (`lastActiveDate` / login and chat activity).
