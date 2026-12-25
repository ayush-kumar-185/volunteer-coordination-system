# Volunteer Coordination System

An AI-assisted community relief coordination platform for NGOs in India. It ingests unstructured help requests from **web forms**, **handwritten/printed photos (AI Vision)**, **WhatsApp text**, and **WhatsApp voice notes (Hindi/English)**, enriches and deduplicates them, matches available volunteers spatially via **PostGIS**, dispatches alerts over **WhatsApp (Twilio)**, and updates an interactive **command dashboard** in real time via **Server-Sent Events (SSE)**.

---

## Key Features

- **Multi-Channel Need Intake**:
  - **Web Form (`/report`)**: Category tile grid, quick-pick affected counts, urgency slider, and duplicate-merge feedback.
  - **Photo Scan AI (`POST /api/ingest/photo`)**: Extracts structured fields directly from handwritten or printed English/Hindi notes using **Gemini 2.5 Flash Vision**.
  - **WhatsApp Text & Voice Notes (`POST /api/ingest/whatsapp`)**: Transcribes audio via **Groq Whisper (`whisper-large-v3`)** and replies immediately with `200 TwiML` + async confirmation.
- **Smart Triage & Spatial Matching**:
  - **Structured LLM Extraction**: Gemini 2.5 Flash native JSON `responseSchema`.
  - **Dynamic Urgency Scoring (`1–10`)**: Combines LLM severity, category weight, affected count, and hours unaddressed.
  - **Geocoding**: 24h in-memory cache + **OpenStreetMap Nominatim** + free **Photon (Komoot)** fallback.
  - **Deduplication**: Merges duplicate open reports within **500 m** (or matching location keywords) inside 24 hours.
  - **Volunteer Matching**: Ranks top 3 available volunteers within **50 km** using PostGIS (`60%` skills, `30%` distance, `10%` weekly hours).
- **Real-Time Admin Dashboard (`/dashboard`)**:
  - Interactive **OpenStreetMap** (`react-leaflet`, **no API key required**) with urgency markers, smooth `flyTo`, legend, and reset view.
  - Live **SSE + TanStack Query** auto-refresh with connection status indicator.
  - **3 Tabs**: `Needs` (search, urgency chips, category/status filters, sort), `Gaps` (unmet 6+ hour needs), and `Team` (volunteer directory with availability toggle).
  - **CSV Export**, **Copy Summary**, **Open in Maps**, **Dispatch**, **Mark Resolved**, and **Unassign & Reopen**.
- **Role-Based Portals**:
  - `ngo_admin` → `/dashboard` (and `/report`); signup protected by `ADMIN_INVITE_CODE`.
  - `field_worker` → `/report`.
  - `volunteer` → `/my-tasks` (accept/decline/complete assignments, Google Maps link, live stats & history) + WhatsApp `YES`/`NO` replies.
- **Security & Testing**:
  - JWT auth + RBAC + volunteer ownership checks.
  - `helmet`, restricted `ALLOWED_ORIGINS` CORS, `express-rate-limit`, `zod` validation, `bcryptjs` (12 rounds), Twilio `X-Twilio-Signature` verification, dedicated-client `FOR UPDATE` DB transactions, and `pino` secret-redacting logs.
  - Automated **Vitest + Supertest** test suite.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS 3 (dark mode), React Router 7, TanStack Query, Axios, React-Leaflet + OpenStreetMap, Native SSE (`EventSource`), Lucide Icons |
| **Backend** | Node.js, Express 5, PostgreSQL + PostGIS (`pg`), Helmet, `express-rate-limit`, Zod, Pino, Multer, JWT, bcryptjs |
| **AI & Messaging** | Google Gemini 2.5 Flash (text & vision), Groq Whisper Large v3 (audio), Twilio WhatsApp API |
| **Geocoding** | OpenStreetMap Nominatim + Photon (Komoot) + 24h TTL cache |
| **Testing** | Vitest + Supertest |

---

## Project Structure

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
│   ├── services/                      # llm, scoring, geocoding, dedup, matching,
│   │                                  # notify, transcribe, events, logger
│   └── tests/                         # Vitest + Supertest suite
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

## Getting Started

### 1. Prerequisites
- Node.js 18+
- PostgreSQL database with the **PostGIS** extension enabled
- API keys: Google Gemini (required), Twilio WhatsApp Sandbox (for WhatsApp), Groq (for voice notes)

### 2. Run Database Migration
Run [001_indexes_and_triggers.sql](backend/migrations/001_indexes_and_triggers.sql) once against your PostgreSQL/PostGIS database to create spatial triggers and `GiST`/B-tree performance indexes.

### 3. Configure Environment Variables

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

### 4. Install & Run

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

## Testing

### Automated Tests (Backend)
```powershell
cd backend
npm test
```

### Production Build (Frontend)
```powershell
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

