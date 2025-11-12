# Frontend (Next.js)

Permission-aware UI for the RBAC backend.

## Setup

1) Env: copy `env.local.example` to `.env.local`:
```
cp env.local.example .env.local
```
Then edit `.env.local` if needed:
```
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

2) Install and run:
```bash
cd auth-rbac-app
npm install
npm run dev
```
App: `http://localhost:3000`

## Features
- Sidebar shows links only if you have read permission for that module
- CRUD pages:
  - `/customers`, `/products`, `/orders`, `/tickets`
  - Buttons (Add/Edit/Delete) only visible if you have create/update/delete permissions
- Admin pages:
  - `/admin/users`, `/admin/roles`, `/admin/modules`

## Common issues
- If you briefly see “no access” then content:
  - This should be resolved: we hide gated content until auth/permissions load
- If no modules appear:
  - Restart backend (startup hook upserts modules) or seed RBAC (see repo README)

## Scripts
- `npm run dev`, `npm run build`, `npm run start`, `npm run lint`
