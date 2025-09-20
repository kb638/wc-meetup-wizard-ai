# World Cup Meetup Wizard (React + Express) — with AI Invite

## What it does
- Suggests 2–3 meetup time windows that avoid major match broadcasts (demo schedule).
- Shows 2 venue ideas.
- Generates a copy-ready invite line.
- **AI polish & translate** button (English + Spanish + Portuguese) using OpenAI.

## Run locally
### Backend
```
cd backend
npm i
# set your OpenAI key for AI features (optional but recommended)
# PowerShell:   setx OPENAI_API_KEY "sk-..."
# macOS/Linux:  export OPENAI_API_KEY="sk-..."
npm run dev   # http://localhost:8080
```

### Frontend
```
cd frontend
npm i
echo VITE_API_BASE_URL=http://localhost:8080 > .env.local
npm run dev   # http://localhost:5173
```

## Deploy
- **Backend (Render)**
  - Root Directory: `backend`
  - Build: `npm ci`
  - Start: `node server.js`
  - Environment:
    - `OPENAI_API_KEY = sk-...` (for AI button)
    - Optional: `ALLOWED_ORIGIN = https://<your-vercel-app>.vercel.app`

- **Frontend (Vercel)**
  - Root Directory: `frontend`
  - Env: `VITE_API_BASE_URL = https://<your-render-backend>.onrender.com`
