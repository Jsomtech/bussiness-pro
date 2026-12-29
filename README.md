<p align="center">
  <img src="./docs/assets/ganacsi-pro-banner.svg" alt="Ganacsi Pro by J-Som Tech — Business Management SaaS Platform" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-14%20App%20Router-002244?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-1769FF?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL%20RLS-1A2853?style=for-the-badge&logo=supabase&logoColor=97F827" alt="Supabase RLS" />
  <img src="https://img.shields.io/badge/Languages-Somali%20%26%20English-97F827?style=for-the-badge&labelColor=002244" alt="Somali and English" />
  <img src="https://img.shields.io/badge/PWA-Installable-002244?style=for-the-badge" alt="PWA" />
</p>

<h2 align="center">Ganacsigaaga Maamul. Kobci Mustaqbalkaaga.</h2>
<p align="center">
  <strong>Ganacsi Pro</strong> is a production-ready, multi-tenant cloud Business Management SaaS &amp; Progressive Web Application owned and developed by <strong>J-Som Tech</strong>.<br/>
  <em>"Ganacsi Wanaagsan, Mustaqbal Wanaagsan!" — "Maaree Ganacsigaaga si Casri ah, Fudud oo Ammaan ah."</em>
</p>

<p align="center">
  <a href="https://jsomtech.github.io/bussiness-pro/">🌐 Product Home Page (GitHub Pages)</a> •
  <a href="#-core-platform-modules">✨ Features</a> •
  <a href="#-saas-architecture">🏗️ Architecture</a> •
  <a href="#-subscription-plans">💳 Pricing Plans</a> •
  <a href="#-quick-start-local-no-db-sandbox-or-supabase">🚀 Quick Start</a> •
  <a href="./docs/DEPLOYMENT.md">☁️ Deploy to Vercel &amp; Supabase</a>
</p>

---

## 🎯 Built for Somali & Growing African Businesses

Designed for retail shops, supermarkets, mini-markets, pharmacies, clothing stores, electronics shops, wholesalers, hardware stores, restaurants, and service SMEs across **Baidoa, Mogadishu, Somalia, and East Africa**:

- **Somali-First Bilingual UX**: Switch seamlessly between **Af-Soomaali** and **English** across navigation, forms, POS, receipts, notifications, and reports without altering underlying financial values.
- **Cash, Credit & Mobile-Money Ready**: Track **Cash, EVC Plus, Zaad, Sahal, Bank Transfer, and Card** payments with SMS transaction references and accountant reconciliation.
- **True Multi-Tenant Isolation**: Every business operates inside an isolated PostgreSQL workspace enforced by **Row-Level Security (RLS)** across **41 tables** and **7 atomic PL/pgSQL ledger RPCs**.
- **Honest Financial Transparency**: Exact decimal currency math (`NUMERIC(14,2)`), immutable stock & debt ledgers, and clearly defined management profit estimates (`Gross Profit = Net Sales − COGS`, `Net Profit = Gross Profit − Approved Operating Expenses`).

---

## ✨ Core Platform Modules

### 1. Public Marketing Website (`/`)
Complete 9-page bilingual SaaS website: **Home**, **Features**, **Solutions**, **Pricing**, **About Us**, **Contact**, **FAQ**, **Login**, and **Register** (with zero fabricated testimonials or fake statistics).

### 2. Business Workspace (`/app/*`)
| Module | Key Capabilities |
| :--- | :--- |
| **11-Step Onboarding** (`/onboarding`) | Guided setup for business profile, currency (`USD` default + configurable currencies), language, main branch, payment channels, first product, and staff invites. |
| **Executive Dashboard** (`/app/dashboard`) | 10 live KPI cards, date-range filters (`Today`, `Yesterday`, `7d`, `30d`, `This Month`, `Last Month`, `Custom`), Recharts Sales/Revenue/Expense/Profit & Payment Breakdown visualizations. |
| **Point of Sale & Receipts** (`/app/pos`, `/app/sales`) | Barcode scanner & SKU search, category filters, discounts, taxes, partial & credit sales, multi-method payment references, instant printable/PDF receipts, and audited returns/refunds. |
| **Products & Inventory** (`/app/products`, `/app/inventory`) | Catalog CRUD, categories, units, reorder alerts, stock valuation, physical stock counts, inter-branch stock transfers, and an **immutable Stock Movement Ledger**. |
| **Customers & Receivables** (`/app/customers`) | Customer directory, credit sales, partial debt collections, overdue tracking, and printable Customer Statements. |
| **Suppliers & Purchases** (`/app/suppliers`, `/app/purchases`) | Supplier payable ledger, purchase orders, **idempotent goods receipts** (preventing duplicate stock additions on retries), and supplier statements. |
| **Expenses & Approvals** (`/app/expenses`) | 9 standard categories (`Rent`, `Electricity`, `Internet`, `Transportation`, `Salaries`, `Maintenance`, `Marketing`, `Supplies`, `Other`), private receipt attachments, and approval workflow. |
| **Payments & Reconciliation** (`/app/payments`) | Centralized inbound/outbound ledger for Cash, EVC Plus, Zaad, Sahal, and Bank Transfers with manual statement reconciliation. |
| **Employees & RBAC** (`/app/employees`) | Staff profiles, 7 role templates with 20 granular permissions, branch scoping, account activation/deactivation, shifts, and activity logs. |
| **15 Financial & Operational Reports** (`/app/reports`) | Daily/Weekly/Monthly/Annual Sales, P&L Estimate, Expenses, Inventory, Stock Valuation, Low Stock, Customer Debt, Supplier Debt, Payments, Product Performance, Employee Activity & Branch Performance — with **CSV** & **Print/PDF** export. |
| **Multi-Branch & Notifications** (`/app/branches`, `/app/notifications`) | Multi-branch operations, branch-scoped access control, and 9-category in-app notification center with per-user preferences. |

### 3. J-Som Tech Super Admin Console (`/admin/*`)
Dedicated platform control plane with strict `platform_admin` / `platform_owner` RBAC and mandatory audited support access justification:
- **10 SaaS KPIs** (Total/Active/Suspended Businesses, Users, Active/Expired Subscriptions, MRR, ARR, New Registrations, Conversion Rate)
- **13 Modules**: Overview, Businesses (Approve/Suspend/Reactivate without ever deleting data), Users, Subscriptions, Configurable Plans & Pricing, Billing Payment Confirmation, Platform Analytics, Support Tickets, Notifications, Bilingual Announcements, Immutable Audit Logs, System Health (`/api/health`), and Platform Settings.

---

## 🏗️ SaaS Architecture

```mermaid
flowchart LR
  Public["Public Website<br/>/, /pricing, /features"] --> Auth["Supabase Auth<br/>& 11-Step Onboarding"]
  Auth --> Workspace["Business Workspace<br/>/app/* (POS, Stock, CRM, Reports)"]
  Auth --> SuperAdmin["J-Som Tech Super Admin<br/>/admin/* (Tenants, Plans, Billing)"]
  Workspace --> RLS["PostgreSQL + RLS (41 Tables)<br/>& 7 Atomic PL/pgSQL Ledger RPCs"]
  SuperAdmin --> RLS
```

---

## 💳 Subscription Plans (Configurable from Super Admin)

| Plan | Monthly (USD) | Annual (USD) | Highlights |
| :--- | :---: | :---: | :--- |
| **Starter (Bilow)** | `$15` | `$150` | 1 Branch, up to 2 staff, POS & receipts, products, customer debts, basic reports |
| **Growth (Koboc)** | `$29` | `$290` | 1 Branch, up to 6 staff, stock ledger, suppliers & purchases, expenses, reconciliation |
| **Business (Ganacsi Weyn)** | `$59` | `$590` | Up to 5 Branches, up to 20 staff, inter-branch transfers, all 15 reports, CSV/PDF exports, RBAC |
| **Enterprise** | `$129` | `$1,290` | Custom branch & user limits, executive consolidated analytics, custom onboarding, priority support |

*All plans include a 14-day free trial. J-Som Tech never deletes tenant records when a subscription expires.*

---

## 🚀 Quick Start (Local No-DB Sandbox or Supabase)

### Option A: Test Immediately Locally (No Database Needed)
```bash
git clone https://github.com/Jsomtech/bussiness-pro.git
cd bussiness-pro
npm install
npm run dev
```
Open **http://localhost:3000/register** — when `.env.local` is not configured locally, Ganacsi Pro activates its **Local No-DB Test Sandbox** (persisted in gitignored `.local-sandbox/db.json`) so you can test Registration, Onboarding, POS, Inventory, Reports, and Super Admin end-to-end. This mode is **automatically disabled** once Supabase credentials are set or when deployed to Vercel.

### Option B: Connect Real Supabase PostgreSQL Database
1. Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and server-only `SUPABASE_SERVICE_ROLE_KEY`.
2. Push all 9 SQL migrations (`0001`–`0009`):
   ```bash
   npx supabase db push
   ```
3. Run quality checks & build:
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```

---

## 📚 Engineering & Operations Documentation

- [Database Schema & Immutable Ledger Reference](./docs/DATABASE_SCHEMA.md)
- [Security Checklist & Risk Register](./docs/SECURITY_CHECKLIST.md)
- [Production Deployment (Vercel + Supabase), Backups & Rollback](./docs/DEPLOYMENT.md)
- [Bilingual User & Operations Guide (Somali & English)](./docs/USER_GUIDE.md)

---

<p align="center">
  <strong>© 2026 J-Som Tech — Ganacsi Pro™</strong><br/>
  <em>Ganacsi Wanaagsan, Mustaqbal Wanaagsan!</em>
</p>
