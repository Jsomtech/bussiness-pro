# Ganacsi Pro — Security Checklist & Risk Register

## 1. Multi-Tenant & Application Security Controls Implemented

- [x] **PostgreSQL Row-Level Security (RLS)**: Enabled across all 41 `public` tables in `0008_rls_policies_and_storage.sql` (verified automatically by `tests/security/rls-and-validation.test.ts`).
- [x] **Zero-Trust `tenant_id` Resolution**: Server Actions resolve `ctx.tenantId` and `ctx.authorizedBranches` from `supabase.auth.getUser()` + verified `tenant_memberships`, never trusting client-supplied tenant identifiers.
- [x] **Granular Backend RBAC**: 20 permission codes (`sales.create`, `sales.discount`, `sales.refund`, `inventory.adjust`, `inventory.transfer`, `expenses.approve`, `payments.reconcile`, `reports.view_financial`, `settings.manage`, etc.) enforced in both Next.js Server Actions and PostgreSQL PL/pgSQL RPCs.
- [x] **Branch-Scoped Authorization**: Cashiers and Branch Managers only read and mutate records belonging to their assigned branch(es) via `auth_user_can_access_branch()`.
- [x] **Secret Isolation**: `SUPABASE_SERVICE_ROLE_KEY` is never prefixed with `NEXT_PUBLIC_`, guarded against browser execution, and verified by automated client-boundary tests.
- [x] **SQL Injection & XSS Defense**: Parameterized Supabase/PostgREST queries, React auto-escaping, strict Zod server-side input validation, and HTTP security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`).
- [x] **CSV Formula Injection Defense**: `serializeToCsv` neutralizes cells starting with `=`, `+`, `-`, `@`.
- [x] **Safe Private File Uploads**: Private buckets (`product-images` 5MB, `expense-receipts` 10MB) enforce `<tenant_id>/...` folder RLS policies, strict MIME allowlists, size caps, and filename sanitization against path traversal.
- [x] **Immutable Audit & Financial Ledgers**: `BEFORE UPDATE OR DELETE` triggers block tampering on `stock_movements`, `customer_ledger_entries`, `supplier_ledger_entries`, and `audit_logs`.
- [x] **Audited Platform Support Access**: Database check constraint `chk_support_justification` requires a >=10 character written justification whenever J-Som Tech Super Admin support actions occur.

---

## 2. Documented Operational & External Risks (Pre-Launch Gates)

1. **Mobile-Money Direct API Settlement (EVC Plus / Zaad / Sahal)**:
   - *Current state*: Safe manual transaction reference capture and accountant statement reconciliation.
   - *Requirement before live API*: Official merchant agreement, sandbox testing, HMAC webhook signature verification, and server-only secret storage.
2. **Edge Rate Limiting**:
   - *Current state*: Supabase Auth built-in rate limits protect sign-in, sign-up, and password recovery endpoints.
   - *Recommendation for high-traffic production*: Enable Vercel WAF / Upstash Redis rate-limiting on `/api/*` routes.
3. **Multi-Factor Authentication (MFA)**:
   - *Recommendation*: Enable Supabase TOTP MFA for Business Owners and all J-Som Tech `platform_admin` / `platform_owner` accounts prior to public launch.
4. **Offline Financial Queueing**:
   - *Current state*: Online-first transactions with idempotency keys and static asset shell PWA caching (`public/sw.js`). Offline financial queueing is intentionally not claimed in v1.0 to guarantee zero ledger divergence.
