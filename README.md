# HabitFlow

Habit tracker PWA monorepo: React + Vite frontend and NestJS + Prisma + PostgreSQL API.

## Requirements
- Node.js 20+
- PostgreSQL 15+

## Local setup
1. Copy `.env.example` to `backend/.env` and configure `DATABASE_URL`, JWT secrets and Google OAuth credentials.
2. Configure `frontend/.env` with `VITE_API_URL=http://localhost:3000/api/v1`.
3. Install dependencies: `npm install`.
4. Generate Prisma client and migrate: `npm run prisma:generate -w backend && npm run prisma:migrate -w backend`.
5. Run API and frontend in separate terminals: `npm run dev:backend` and `npm run dev:frontend`.

## Deployment
- Vercel: project root `frontend`, build `npm run build`, output `dist`, env `VITE_API_URL=https://YOUR-RENDER-SERVICE.onrender.com/api/v1`.
- Render: create a Web Service from this repository, root directory `backend`, build `npm install && npx prisma generate && npm run build`, start `npx prisma migrate deploy && npm run start:prod`. Set `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `FRONTEND_URL`, and Google OAuth values.
- Render PostgreSQL is configured separately. Use the *internal* database URL for the API service in the same region.

Google OAuth requires creating a Google OAuth Web Client and registering the callback URL shown in `GOOGLE_CALLBACK_URL`.

## MVP notes
- Offline mode is read-only: previously fetched habits and dashboard are cached in IndexedDB; mutations are disabled offline.
- Reminder notifications use the browser Notification API and are scheduled while the app is open. Reliable background notifications require Web Push and a server-side scheduler, intentionally outside this MVP.
