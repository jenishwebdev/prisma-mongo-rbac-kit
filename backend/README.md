# FastAPI Backend

FastAPI backend for the RBAC application using MongoDB and JWT.

## Setup

1) Environment
Copy `env.example` to `.env`:
```
cp env.example .env
```
Then edit `.env` if needed:
```
DATABASE_URL=mongodb://localhost:27017
DATABASE_NAME=auth_rbac_app
JWT_SECRET_KEY=replace-with-a-strong-random-secret
JWT_ALGORITHM=HS256
JWT_ACCESS_TOKEN_EXPIRE_MINUTES=60
CORS_ORIGINS=http://localhost:3000
```

2) Install dependencies
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
```

3) Run
```bash
uvicorn main:app --reload --port 8000
```
Docs: `http://localhost:8000/docs`

## RBAC
- Startup upserts modules: `customers, products, orders, tickets, users, roles, modules`
- Seed dummy role permissions (requires SUPER_ADMIN):
  - `POST /api/admin/setup/seed-rbac`
  - Roles: SUPER_ADMIN (all), ADMIN, MANAGER, EDITOR, VIEWER, SUPPORT
- SUPER_ADMIN bypass: any user with role name `SUPER_ADMIN` has full access.

Bootstrap tip: manually create a SUPER_ADMIN role and assign it to your first user in MongoDB, then call the seed endpoint.

## Key endpoints

Auth:
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`

Admin (role-based permissions):
- `GET /api/admin/users`, `PUT /api/admin/users/{id}`
- `GET/POST/PUT/DELETE /api/admin/roles...`
- `GET /api/admin/permissions/me` (effective module permissions)
- `POST /api/admin/setup/seed-rbac`

Resources (role-based module permissions):
- `/api/resources/customers` (GET/POST) and `/api/resources/customers/{id}` (GET/PUT/DELETE)
- Same pattern for `products`, `orders`, `tickets`

## Auth header
```
Authorization: Bearer <token>
```
