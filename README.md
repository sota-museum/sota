# Space of the Arts

> A museum cluster web platform — exhibit discovery, online tours, ticket booking, souvenir shop, and cluster map.

[![CI](https://github.com/sota-museum/sota/actions/workflows/ci.yml/badge.svg)](https://github.com/sota-museum/sota/actions/workflows/ci.yml)
[![Vercel](https://img.shields.io/badge/deployed-vercel-black?logo=vercel)](https://sota-theta-orcin.vercel.app)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**Live:** [sota-theta-orcin.vercel.app](https://sota-theta-orcin.vercel.app)

---

## Overview

Space of the Arts (Sota) is a full-stack web platform for a fictional cluster of Smithsonian-affiliated museums. Artifact data is sourced from the [Smithsonian Open Access API](https://www.si.edu/openaccess) (21 museums in Washington D.C., 5.1 million digitized objects, CC0 license). Business logic — exhibitions, ticketing, souvenir orders — is designed by the team, modeled after real museum operations.

> Academic project — NMCNPM (Introduction to Software Engineering), Group 08. Not affiliated with the Smithsonian Institution.

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 16 (App Router) · React 19 · TypeScript 5 · Tailwind CSS · shadcn/ui |
| Backend | Express.js · Drizzle ORM (`sota-backend` repo) |
| Database | PostgreSQL via Supabase |
| Auth | Supabase Auth |
| Payment | VNPay Sandbox (optional) |
| CI/CD | GitHub Actions → Vercel |

---

## Features

**Visitor-facing**
- Artifact/artwork showcase powered by real Smithsonian data
- Online gallery tours
- Slot-based ticket booking with QR confirmation
- Souvenir shop with cart and order history
- Museum cluster map

**Admin panel** (`/admin`)
- Manage museums, exhibitions, tickets, products, and users

---

## Getting Started

### Prerequisites

- Node.js 22+
- A Supabase project (URL + anon key)
- Backend running on port 3000 ([`sota-backend`](https://github.com/sota-museum/sota-backend))

### Installation

```bash
cd web
npm install
cp .env.example .env.local
```

Fill in `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
NEXT_PUBLIC_API_URL=http://localhost:3000
```

```bash
npx next dev -p 3001   # port 3000 is reserved for the Express backend
```

Open [http://localhost:3001](http://localhost:3001).

---

## Project Structure

```
sota/
├── docs/                   # Team docs (planning, assignments, worklog)
└── web/                    # Next.js frontend (run all npm commands here)
    ├── e2e/                # Playwright end-to-end tests
    └── src/
        ├── app/            # Next.js routes (App Router)
        ├── components/     # auth, booking, home, museum, shop, site
        ├── lib/            # Museum data, cart, API client, supabase/
        └── tests/          # Vitest unit tests
```

---

## Development Workflow

Before opening a PR, verify all checks pass locally:

```bash
npm run lint          # ESLint + Biome
npm run check         # Biome format check
npx tsc --noEmit      # TypeScript
npm run test:coverage # Vitest
npm run build         # Next.js production build
npm run e2e           # Playwright (auto-starts dev server on port 3001)
```

CI runs the same checks on every PR. Merging requires all checks green + 1 reviewer approval.

---

## Payment Integration (VNPay Sandbox)

VNPay is opt-in. To enable:

1. Apply the VNPay migration on the backend database and set `VNPAY_SANDBOX_TMN_CODE`, `VNPAY_SANDBOX_HASH_SECRET`, and `VNPAY_SANDBOX_RETURN_URL` (pointing to `/gio-hang/ket-qua-vnpay` on the frontend). Keep secrets server-side only.
2. Configure IPN in the VNPay Sandbox dashboard to call the backend's public HTTPS endpoint `/api/v1/payments/vnpay/ipn`.
3. Set `NEXT_PUBLIC_VNPAY_SANDBOX_ENABLED=true` and rebuild the frontend.

The **Confirm test order** button uses the simulated flow and is always available regardless of VNPay configuration.

---

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for branch naming, commit conventions, and code style guidelines.
