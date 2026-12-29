-- =============================================================================
-- GANACSI PRO (J-SOM TECH) — MIGRATION 0001: EXTENSIONS, ENUMS & TRIGGERS
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "citext";

-- Platform & Tenant lifecycle
CREATE TYPE tenant_status AS ENUM ('trial', 'active', 'past_due', 'suspended', 'archived');
CREATE TYPE platform_role AS ENUM ('user', 'platform_support', 'platform_admin', 'platform_owner');
CREATE TYPE membership_status AS ENUM ('invited', 'active', 'suspended', 'deactivated');

-- Inventory & Catalog
CREATE TYPE product_status AS ENUM ('active', 'archived', 'draft');
CREATE TYPE stock_movement_type AS ENUM (
  'initial_stock',
  'purchase_receipt',
  'sale_deduction',
  'sale_return',
  'adjustment_in',
  'adjustment_out',
  'transfer_out',
  'transfer_in',
  'count_variance'
);
CREATE TYPE stock_count_status AS ENUM ('draft', 'in_progress', 'completed', 'cancelled');

-- Sales, Payments & Receivables
CREATE TYPE sale_status AS ENUM ('completed', 'partially_paid', 'credit', 'partially_returned', 'returned', 'voided');
CREATE TYPE payment_method_type AS ENUM (
  'cash',
  'evc_plus',
  'zaad',
  'sahal',
  'bank_transfer',
  'card',
  'other'
);
CREATE TYPE payment_status AS ENUM ('recorded', 'reconciled', 'disputed', 'refunded', 'voided');
CREATE TYPE payment_direction AS ENUM ('inbound', 'outbound');
CREATE TYPE ledger_entry_type AS ENUM ('credit_sale', 'payment_received', 'refund_issued', 'purchase_invoice', 'supplier_payment', 'opening_balance', 'adjustment');

-- Purchases & Expenses
CREATE TYPE purchase_order_status AS ENUM ('draft', 'ordered', 'partially_received', 'received', 'cancelled');
CREATE TYPE expense_status AS ENUM ('draft', 'pending_approval', 'approved', 'rejected', 'paid');

-- SaaS Subscriptions & Support
CREATE TYPE billing_interval AS ENUM ('monthly', 'annual');
CREATE TYPE subscription_status AS ENUM ('trialing', 'active', 'past_due', 'grace_period', 'suspended', 'cancelled', 'expired');
CREATE TYPE ticket_status AS ENUM ('open', 'in_progress', 'waiting_on_customer', 'resolved', 'closed');
CREATE TYPE ticket_priority AS ENUM ('low', 'normal', 'high', 'urgent');
CREATE TYPE notification_severity AS ENUM ('info', 'success', 'warning', 'critical');

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;
