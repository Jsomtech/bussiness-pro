-- =============================================================================
-- GANACSI PRO (J-SOM TECH) — MIGRATION 0006: SAAS SUBSCRIPTIONS, NOTIFICATIONS & SYSTEM
-- =============================================================================

-- 1. Subscription Plans (Configurable from J-Som Tech Super Admin)
CREATE TABLE public.subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_so TEXT NOT NULL,
  description_en TEXT NOT NULL,
  description_so TEXT NOT NULL,
  currency_code CHAR(3) NOT NULL DEFAULT 'USD',
  monthly_price NUMERIC(14,2) NOT NULL CHECK (monthly_price >= 0),
  annual_price NUMERIC(14,2) NOT NULL CHECK (annual_price >= 0),
  trial_days INTEGER NOT NULL DEFAULT 14 CHECK (trial_days >= 0),
  grace_period_days INTEGER NOT NULL DEFAULT 7 CHECK (grace_period_days >= 0),
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 1,
  features_en TEXT[] NOT NULL DEFAULT '{}',
  features_so TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_subscription_plans_updated_at
BEFORE UPDATE ON public.subscription_plans
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Feature Limits per Plan
CREATE TABLE public.feature_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL UNIQUE REFERENCES public.subscription_plans(id) ON DELETE CASCADE,
  max_branches INTEGER NOT NULL DEFAULT 1,
  max_users INTEGER NOT NULL DEFAULT 2,
  max_products INTEGER NOT NULL DEFAULT 500,
  allow_multi_branch BOOLEAN NOT NULL DEFAULT FALSE,
  allow_suppliers_purchases BOOLEAN NOT NULL DEFAULT FALSE,
  allow_expenses BOOLEAN NOT NULL DEFAULT FALSE,
  allow_advanced_reports BOOLEAN NOT NULL DEFAULT FALSE,
  allow_exports BOOLEAN NOT NULL DEFAULT FALSE,
  allow_custom_roles BOOLEAN NOT NULL DEFAULT FALSE,
  priority_support BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_feature_limits_updated_at
BEFORE UPDATE ON public.feature_limits
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Tenant Subscriptions (Never deletes tenant data on expiry)
CREATE TABLE public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE RESTRICT,
  plan_id UUID NOT NULL REFERENCES public.subscription_plans(id) ON DELETE RESTRICT,
  billing_interval billing_interval NOT NULL DEFAULT 'monthly',
  status subscription_status NOT NULL DEFAULT 'trialing',
  currency_code CHAR(3) NOT NULL DEFAULT 'USD',
  unit_price NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (unit_price >= 0),
  trial_starts_at TIMESTAMPTZ,
  trial_ends_at TIMESTAMPTZ,
  current_period_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  current_period_end TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '14 days'),
  grace_ends_at TIMESTAMPTZ,
  cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
  suspended_at TIMESTAMPTZ,
  custom_max_branches INTEGER,
  custom_max_users INTEGER,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_subscriptions_status ON public.subscriptions(status, current_period_end);

CREATE TRIGGER trg_subscriptions_updated_at
BEFORE UPDATE ON public.subscriptions
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Subscription Billing Events & Invoices (Separate from tenant retail payments)
CREATE TABLE public.billing_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  subscription_id UUID NOT NULL REFERENCES public.subscriptions(id) ON DELETE RESTRICT,
  plan_id UUID REFERENCES public.subscription_plans(id) ON DELETE SET NULL,
  invoice_number TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL CHECK (event_type IN ('trial_started', 'invoice_issued', 'payment_confirmed', 'plan_upgraded', 'plan_downgraded', 'renewed', 'suspended', 'reactivated', 'refund_issued')),
  billing_interval billing_interval NOT NULL DEFAULT 'monthly',
  currency_code CHAR(3) NOT NULL DEFAULT 'USD',
  amount NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (amount >= 0),
  payment_method payment_method_type,
  payment_reference TEXT,
  payment_status TEXT NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded', 'waived')),
  confirmed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes TEXT,
  period_start TIMESTAMPTZ,
  period_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_billing_events_tenant ON public.billing_events(tenant_id, created_at DESC);

-- 5. Platform Announcements (Published by J-Som Tech Super Admin)
CREATE TABLE public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title_en TEXT NOT NULL,
  title_so TEXT NOT NULL,
  body_en TEXT NOT NULL,
  body_so TEXT NOT NULL,
  severity notification_severity NOT NULL DEFAULT 'info',
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_announcements_updated_at
BEFORE UPDATE ON public.announcements
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. In-App Notifications & Preferences
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  recipient_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN (
    'low_stock',
    'new_sale',
    'large_discount',
    'refund',
    'customer_debt',
    'supplier_payment_due',
    'subscription_expiry',
    'employee_invitation',
    'system_announcement'
  )),
  severity notification_severity NOT NULL DEFAULT 'info',
  title_en TEXT NOT NULL,
  title_so TEXT NOT NULL,
  message_en TEXT NOT NULL,
  message_so TEXT NOT NULL,
  action_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_tenant_read ON public.notifications(tenant_id, is_read, created_at DESC);
CREATE INDEX idx_notifications_recipient ON public.notifications(recipient_user_id, is_read, created_at DESC);

CREATE TABLE public.notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  low_stock BOOLEAN NOT NULL DEFAULT TRUE,
  new_sale BOOLEAN NOT NULL DEFAULT FALSE,
  large_discount BOOLEAN NOT NULL DEFAULT TRUE,
  refund BOOLEAN NOT NULL DEFAULT TRUE,
  customer_debt BOOLEAN NOT NULL DEFAULT TRUE,
  supplier_payment_due BOOLEAN NOT NULL DEFAULT TRUE,
  subscription_expiry BOOLEAN NOT NULL DEFAULT TRUE,
  employee_invitation BOOLEAN NOT NULL DEFAULT TRUE,
  system_announcement BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, tenant_id)
);

-- 7. Immutable Audit Logs (Protected from ordinary tenant tampering)
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE SET NULL,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  actor_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role TEXT,
  is_platform_support_access BOOLEAN NOT NULL DEFAULT FALSE,
  support_justification TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_support_justification CHECK (
    NOT is_platform_support_access OR (support_justification IS NOT NULL AND length(trim(support_justification)) >= 10)
  )
);

CREATE INDEX idx_audit_logs_tenant ON public.audit_logs(tenant_id, created_at DESC);
CREATE INDEX idx_audit_logs_actor ON public.audit_logs(actor_user_id, created_at DESC);
CREATE INDEX idx_audit_logs_platform ON public.audit_logs(is_platform_support_access, created_at DESC);

CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE ON public.audit_logs
FOR EACH ROW EXECUTE FUNCTION public.prevent_immutable_ledger_mutation();

-- 8. Support Tickets & Messages
CREATE TABLE public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number TEXT NOT NULL UNIQUE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  subject TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  priority ticket_priority NOT NULL DEFAULT 'normal',
  status ticket_status NOT NULL DEFAULT 'open',
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_support_tickets_tenant ON public.support_tickets(tenant_id, created_at DESC);
CREATE INDEX idx_support_tickets_status ON public.support_tickets(status, priority);

CREATE TRIGGER trg_support_tickets_updated_at
BEFORE UPDATE ON public.support_tickets
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.support_ticket_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  sender_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  is_staff_reply BOOLEAN NOT NULL DEFAULT FALSE,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_support_messages_ticket ON public.support_ticket_messages(ticket_id, created_at ASC);
