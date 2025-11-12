# Authorization and Authentication (RBAC) Monorepo

This repo contains:
- `backend/` FastAPI + MongoDB API with JWT auth and role-based module permissions
- `auth-rbac-app/` Next.js 14 frontend with permission-aware UI and CRUD pages

## Quick Start

1) Backend - create an environment file `backend/.env`:

```
DATABASE_URL=mongodb://localhost:27017
DATABASE_NAME=auth_rbac_app
JWT_SECRET_KEY=replace-with-a-strong-random-secret
JWT_ALGORITHM=HS256
JWT_ACCESS_TOKEN_EXPIRE_MINUTES=60
CORS_ORIGINS=http://localhost:3000
```

2) Start the backend:
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
API: `http://localhost:8000` (Docs at `/docs`)

3) Frontend - create an env file `auth-rbac-app/.env.local`:
```
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

4) Start the frontend:
```bash
cd auth-rbac-app
npm install
npm run dev
```
App: `http://localhost:3000`

## RBAC and Modules

- On backend startup, the following modules are upserted automatically:
  - `customers`, `products`, `orders`, `tickets`, `users`, `roles`, `modules`
- To seed a standard role permissions profile (dummy permissions):
  - Register and login, then promote a user to SUPER_ADMIN (see Bootstrapping below), or use an existing SUPER_ADMIN
  - Call:
    - `POST /api/admin/setup/seed-rbac` (requires SUPER_ADMIN)
  - This creates roles [SUPER_ADMIN, ADMIN, MANAGER, EDITOR, VIEWER, SUPPORT] and grants sensible module permissions.
- SUPER_ADMIN has implicit access to all modules and actions.

### Bootstrapping SUPER_ADMIN (first-time)
Because admin endpoints require permissions, you must bootstrap an initial SUPER_ADMIN:
- Option A (Mongo shell):
  - Insert role: `{ name: "SUPER_ADMIN", hierarchy: 100, isActive: true }`
  - Add that role’s ObjectId to your user’s `roles` array
- Option B:
  - Create a `ROLES` document with name "SUPER_ADMIN", then update your user document to include that role id in `roles`
After this, login and call `POST /api/admin/setup/seed-rbac`.

## Feature Overview

- Frontend:
  - Sidebar shows only routes you can read (`hasModulePermission(module, 'read')`)
  - CRUD pages: `/customers`, `/products`, `/orders`, `/tickets`
    - Buttons are conditionally shown based on create/update/delete permissions
  - Admin: `/admin/users`, `/admin/roles`, `/admin/modules`
- Backend:
  - JWT auth: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
  - Admin users/roles management and role-based module permissions
  - Resource CRUD: `/api/resources/{customers|products|orders|tickets}`

## Environment Files

We do not commit real `.env` files. Only examples should be pushed:
- `backend/.env` (local only) – see example block above
- `auth-rbac-app/.env.local` (local only) – see example block above

## Scripts
- Backend: `uvicorn main:app --reload --port 8000`
- Frontend: `npm run dev`

## Notes
- Avoid using `any` in TypeScript; ESLint is configured accordingly.
- If modules are missing in UI, restart backend (startup hook upserts them).
- If authorizations seem off for the first user, bootstrap a SUPER_ADMIN as described above and run the seed endpoint.


