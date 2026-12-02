# HabitFlow

Habit tracker PWA monorepo: React + Vite frontend and NestJS + Prisma + PostgreSQL API.

## Structure
- `frontend/`: React PWA (Vite, Workbox, IndexedDB cache)
- `backend/`: NestJS REST API, JWT/Google authentication and Prisma
- `docs/`: architecture notes

## Deployment
- Vercel: set project root to `frontend`, build command `npm run build`, output `dist`, and `VITE_API_URL` to the Render API URL ending in `/api/v1`.
- Render: create a Node Web Service with root directory `backend`; build `npm install && npx prisma generate && npm run build`; start `npx prisma migrate deploy && npm run start:prod`.

Configure `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `FRONTEND_URL` and Google OAuth credentials in Render. Never commit real secrets.

## MVP notes
Offline mode is read-only and uses previously fetched data. Reminders use browser notifications while the app is open; reliable background delivery requires Web Push and a server scheduler, which are outside this MVP.
