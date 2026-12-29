# Ganacsi Pro — Production Deployment, Backup & Rollback Guide

## 1. Prerequisites
- **GitHub** repository (private, owned by J-Som Tech)
- **Supabase** production project + separate staging project (PostgreSQL 15+)
- **Vercel** team project connected to GitHub

---

## 2. Supabase Database Provisioning

1. Link the Supabase CLI to your production project:
   ```bash
   npx supabase login
   npx supabase link --project-ref <YOUR_PROD_PROJECT_REF>
   ```
2. Push all 9 migrations in order:
   ```bash
   npx supabase db push
   ```
3. Configure **Supabase Auth → URL Configuration**:
   - **Site URL**: `https://ganacsipro.so` (or your production domain)
   - **Redirect URLs**: `https://ganacsipro.so/api/auth/callback`
4. Promote the initial J-Som Tech Super Admin user (run once in Supabase SQL Editor after registering your admin account):
   ```sql
   UPDATE public.profiles
   SET platform_role = 'platform_owner'
   WHERE email = 'admin@jsomtech.so';
   ```

---

## 3. Vercel Frontend Deployment

1. Import the GitHub repository into **Vercel**.
2. Set the Production Environment Variables (never commit these to Git):
   - `NEXT_PUBLIC_APP_URL` = `https://ganacsipro.so`
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://<prod-ref>.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `<prod-anon-key>`
   - `SUPABASE_SERVICE_ROLE_KEY` = `<prod-service-role-key>` *(Server-only, encrypted)*
   - `SUPPORT_CONTACT_EMAIL` = `support@jsomtech.so`
   - `SUPPORT_CONTACT_PHONE` = `+252-61-XXXXXXX`
3. Deploy and verify `/api/health` returns `{"status":"healthy","database":"connected","rlsEnforced":true}`.

---

## 4. Backup, Monitoring & Rollback Strategy

- **Automated Backups**: Enable Supabase Pro daily automated backups and Point-in-Time Recovery (PITR). Test restoring a backup into the staging project before onboarding paying customers.
- **Health & Error Monitoring**: Point an uptime monitor (e.g., BetterStack / Vercel Monitoring) at `GET /api/health` every 60 seconds and review `/admin/system-health` and `/admin/audit-logs` daily.
- **Frontend Rollback**: In Vercel → Deployments, use **Instant Rollback** to revert to the previous immutable production build within seconds if a UI regression occurs.
- **Database Migration Rollback**: All schema migrations must be forward-compatible (additive columns/tables). Never run destructive `DROP TABLE` or `DROP COLUMN` commands against production tenant tables.
