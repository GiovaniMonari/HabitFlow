# HabitFlow architecture

- React/Vite PWA hosted on Vercel.
- NestJS REST API hosted on Render.
- PostgreSQL managed by Render; Prisma migrations are run at service start.
- Read-only offline cache: Workbox caches static assets; Dexie stores last successful `/habits` and `/dashboard` responses. Mutations are disabled while offline.
- Auth: email/password with bcrypt and short-lived JWT; Google OAuth endpoint requires provider configuration (OAuth passport callback to be completed before enabling in production).

## API
`POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`
`GET/POST /api/v1/habits`, `PATCH/DELETE /api/v1/habits/:id`
`POST /api/v1/habits/:id/completions`, `DELETE /api/v1/habits/:id/completions?date=YYYY-MM-DD`
`GET /api/v1/dashboard`, `GET /api/v1/health`
