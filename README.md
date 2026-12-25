# VolunteerConnect 🤝
# Demo Video link - https://youtu.be/1cp1YrcmxkI?si=RwgXJbUfTfLWqMPm

## For Trial Use
- **Admin**: `username = piyush@gmail.com` | `password = piyush@234`
- **Field Worker**: `username = ravi@gmail.com` | `password = ravi@234`
- **Volunteer**: `username = kishore@gmail.com` | `password = kishore@234`

> An AI-powered volunteer coordination system that connects community needs to the right volunteers — in real time.

[![express](https://img.shields.io/badge/Backend-express-009688?style=flat-square)](https://expressjs.com/)
[![React](https://img.shields.io/badge/Frontend-React-61DAFB?style=flat-square)](https://react.dev/)
[![Neon](https://img.shields.io/badge/Database-neon-3ECF8E?style=flat-square)](https://console.neon.tech/)
[![Gemini](https://img.shields.io/badge/AI-Gemini%20API-4285F4?style=flat-square)](https://ai.google.dev/)
[![Twilio](https://img.shields.io/badge/Notifications-Twilio-F22F46?style=flat-square)](https://twilio.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)](LICENSE)

---

## 📌 The Problem

India has over 3 million registered NGOs, yet resource misallocation remains one of the biggest reasons social programs underdeliver. Community need data sits scattered across WhatsApp chats, paper surveys, and spreadsheets — while volunteers go unmatched to urgent needs nearby.

**VolunteerConnect solves this end-to-end:**  
Messy field data → AI processing → smart volunteer dispatch → real-time impact tracking.

---

## ✨ Features

### Data Ingestion
- **Multi-channel intake** — web form (`/report`), handwritten/printed photo scan via **Gemini 2.5 Flash Vision** (`POST /api/ingest/photo`), WhatsApp text, and WhatsApp voice notes (**Groq Whisper `whisper-large-v3`**).
- **Structured AI extraction** — Gemini 2.5 Flash native JSON `responseSchema` parses English, Hindi, and mixed-language reports reliably.
- **Instant Twilio webhook ack** — returns `200 TwiML` immediately and processes reports asynchronously with a follow-up WhatsApp confirmation.
- **Free resilient geocoding** — 24h in-memory TTL cache + **OpenStreetMap Nominatim** primary + **Photon (Komoot)** fallback.

### Intelligence & Data Integrity
- **Urgency scoring (`1–10`)** — weighted formula combining LLM urgency, category severity, people affected, and hours open.
- **Geospatial volunteer matching** — PostGIS (`ST_DWithin` within 50 km) ranks top 3 available volunteers by skill overlap (`60%`), distance (`30%`), and weekly availability (`10%`).
- **Gap detection** — flags needs open for **6+ hours** with no volunteer assigned.
- **Deduplication** — merges duplicate open reports from the last 24 hours within **500 m** (or matching location keywords) across both web and WhatsApp channels.
- **Race-safe dispatch** — dedicated-client PostgreSQL transactions with `FOR UPDATE` row locking prevent double-booking.

### Action & Real-Time Dashboard
- **Live Command Center (`/dashboard`)** — interactive **OpenStreetMap** (`react-leaflet`, **no API key required**) with urgency markers, smooth `flyTo`, legend, and reset view.
- **Real-time updates** — native **Server-Sent Events (SSE)** stream (`/api/events`) paired with **TanStack Query** automatic cache invalidation.
- **Admin Tabs**: `Needs` (search, urgency chips, category/status filters, sort), `Gaps` (6+ hour unmet needs), and `Team` (volunteer directory with availability toggle).
- **Operational actions**: **+ New Report**, **Export CSV**, **Open in Maps**, **Copy Summary**, **Dispatch Volunteer**, **Mark Resolved**, and **Unassign & Reopen**.
- **Volunteer portal (`/my-tasks`)** — live active assignment card, **Accept / Decline / Complete** actions, Google Maps link, personal impact stats, and task history; plus WhatsApp `YES`/`NO` replies.

### Security
- JWT authentication + RBAC (`ngo_admin`, `field_worker`, `volunteer`) + volunteer resource ownership checks.
- Admin signup protected by `ADMIN_INVITE_CODE`.
- `helmet`, restricted `ALLOWED_ORIGINS` CORS, `express-rate-limit`, `zod` request validation, `bcryptjs` (12 rounds), Twilio `X-Twilio-Signature` verification, and `pino` secret-redacting logs.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS 3 (dark mode), React Router 7, TanStack Query, Axios, React-Leaflet + OpenStreetMap, Native SSE (`EventSource`), Lucide Icons |
| **Backend** | Node.js, Express 5, PostgreSQL + PostGIS (Neon, via `pg`), Helmet, `express-rate-limit`, Zod, Pino, Multer, JWT, bcryptjs |
| **AI & Messaging** | Google Gemini 2.5 Flash (text & vision), Groq Whisper Large v3 (audio), Twilio WhatsApp API |
| **Geocoding** | OpenStreetMap Nominatim + Photon (Komoot) + 24h TTL cache |
| **Testing** | Vitest + Supertest |

---

## 📁 Project Structure

```text
volunteer-coordination-system/
├── backend/
│   ├── index.js                       # Express app & route mounting
│   ├── db.js                          # PostgreSQL connection pool
│   ├── schemas.js                     # Zod request validation schemas
│   ├── migrations/
│   │   └── 001_indexes_and_triggers.sql
│   ├── middleware/                    # auth.js, twilioAuth.js, validate.js
│   ├── routes/                        # auth, ingest, ingestPhoto, ingestWhatsapp,
│   │                                  # needs, matches, dispatch, volunteers,
│   │                                  # volunteerRespond, events
│   └── services/                      # llm, scoring, geocoding, dedup, matching,
│                                      # notify, transcribe, events, logger
└── frontend/
    └── src/
        ├── pages/                     # Login, Register, VolunteerRegister,
        │                              # Report, VolunteerTaskPage
        ├── components/                # Dashboard, NeedsMap, NeedDetailPanel,
        │                              # GapsTab, VolunteersTab, ProtectedRoute, UserMenu
        ├── context/AuthContext.jsx
        ├── hooks/useRealtimeEvents.js
        └── services/api.js
```

---

## 🚀 Getting Started

### 1. Run Database Migration
Run `backend/migrations/001_indexes_and_triggers.sql` once against your PostgreSQL/PostGIS database to create spatial triggers and `GiST`/B-tree performance indexes.

### 2. Configure Environment Variables

**`backend/.env`**
```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/DB_NAME?sslmode=require
JWT_SECRET=a-long-random-secret-string
GEMINI_API_KEY=your_gemini_api_key
ADMIN_INVITE_CODE=choose-a-secret-admin-code

# WhatsApp (Twilio Sandbox)
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886

# Voice notes (Groq Whisper)
GROQ_API_KEY=your_groq_api_key

# Optional / Production
PORT=8080
NODE_ENV=development
ALLOWED_ORIGINS=http://localhost:5173
ENFORCE_TWILIO_SIGNATURE=false
ASYNC_WEBHOOK_PROCESSING=true
LOG_LEVEL=info
```

**`frontend/.env.local`**
```env
VITE_API_URL=http://localhost:8080
```

### 3. Install & Run

```powershell
# Terminal 1 — Backend (http://localhost:8080)
cd backend
npm install
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd frontend
npm install
npm run dev
```

---

## 🧪 Testing & Build

```powershell
# Run backend tests (Vitest + Supertest)
cd backend
npm test

# Build frontend for production
cd frontend
npm run build
```

### Testing WhatsApp Locally (Free Twilio Sandbox)
1. Enable Twilio's free WhatsApp Sandbox and join it from your phone.
2. Expose your local backend:
   ```powershell
   ngrok http 8080
   ```
3. Set Sandbox webhook URL to `https://<your-ngrok-url>/api/ingest/whatsapp` (keep `ENFORCE_TWILIO_SIGNATURE=false` locally).
