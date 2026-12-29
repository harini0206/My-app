# Visora REST API Reference

Base URL: `http://localhost:5000/api/v1`

## Health
- `GET /health` — Service & database connectivity status.

## Authentication (`/auth`)
- `POST /auth/register` — Register a new resident/guard/admin account.
- `POST /auth/login` — Authenticate and receive JWT + user profile.
- `GET /auth/me` — Get current authenticated user profile (Bearer token required).

## Visitors (`/visitors`)
- `GET /visitors` — List visitor logs (filtered by role: residents see their unit's visitors; guards/admins see all). Supports `?status=`, `?search=`, `?limit=`.
- `GET /visitors/stats` — Dashboard summary counts (inside now, pending approval, today's total, checked out).
- `POST /visitors` — Create a visitor log / pre-approval pass (generates 6-char `passCode`).
- `POST /visitors/verify-pass` — Guard verifies a `passCode` and optionally checks the visitor in.
- `PATCH /visitors/:id/status` — Update visitor status (`approved`, `checked_in`, `checked_out`, `denied`).

## Users (`/users`)
- `GET /users` — Admin lists all residents, guards, and admins.
- `PATCH /users/:id/status` — Admin activates/deactivates a user account.

## Security Alerts (`/alerts`)
- `GET /alerts` — List active and resolved neighbourhood alerts.
- `POST /alerts` — Create a security alert (Guard/Admin).
- `PATCH /alerts/:id/resolve` — Resolve an alert (Admin/Guard).
