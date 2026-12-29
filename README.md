# GANACSI PRO — Business Management SaaS Platform
**By J-Som Tech** | *"Ganacsi Wanaagsan, Mustaqbal Wanaagsan!"*

Ganacsi Pro is a multi-tenant cloud business operating system and Progressive Web Application (PWA) built by **J-Som Tech** for Somali and growing African enterprises — including retail shops, supermarkets, mini-markets, pharmacies, clothing stores, electronics shops, wholesalers, hardware stores, restaurants, and service SMEs.

---

## Core Environments

1. **Public Marketing Website** (`/`, `/features`, `/solutions`, `/pricing`, `/about`, `/contact`, `/faq`, `/login`, `/register`)
2. **Authenticated Business Workspace** (`/onboarding`, `/app/dashboard`, `/app/pos`, `/app/sales`, `/app/products`, `/app/inventory`, `/app/customers`, `/app/suppliers`, `/app/purchases`, `/app/expenses`, `/app/employees`, `/app/payments`, `/app/reports`, `/app/branches`, `/app/notifications`, `/app/subscription`, `/app/settings`, `/app/help`)
3. **J-Som Tech Super Admin Console** (`/admin`, `/admin/businesses`, `/admin/users`, `/admin/subscriptions`, `/admin/plans`, `/admin/payments`, `/admin/analytics`, `/admin/support`, `/admin/notifications`, `/admin/announcements`, `/admin/audit-logs`, `/admin/system-health`, `/admin/settings`)

---

## Technology Stack

- **Frontend**: Next.js (App Router), React, TypeScript, Tailwind CSS, Recharts, Lucide Icons
- **Backend & Database**: Supabase (PostgreSQL 15+, Supabase Auth, Private Storage Buckets, Row-Level Security, Atomic PL/pgSQL Transactional RPCs)
- **Localization**: Full Somali (`so` — default) and English (`en`) dictionary parity
- **Testing**: Vitest automated unit, security/RLS policy, and workflow integration suites

---

## Quick Local Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment variables**:
   Copy `.env.example` to `.env.local` and fill in your Supabase project credentials:
   ```bash
   cp .env.example .env.local
   ```
3. **Apply PostgreSQL migrations (`0001` through `0009`)**:
   ```bash
   npx supabase db push
   ```
   *(Or paste `supabase/migrations/0001_*.sql` through `0009_*.sql` in order in your Supabase SQL Editor.)*
4. **Start development server**:
   ```bash
   npm run dev
   ```
5. **Run verification checks**:
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```

---

## Documentation Index

- [Database Schema & Ledger Reference](./docs/DATABASE_SCHEMA.md)
- [Security Checklist & Risk Register](./docs/SECURITY_CHECKLIST.md)
- [Production Deployment, Backups & Rollback Guide](./docs/DEPLOYMENT.md)
- [Bilingual User & Operations Guide (Somali & English)](./docs/USER_GUIDE.md)
