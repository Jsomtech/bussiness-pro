-- =============================================================================
-- GANACSI PRO (J-SOM TECH) — MIGRATION 0004: CUSTOMERS, SALES, INVOICES, PAYMENTS & RETURNS
-- =============================================================================

-- 1. Customers
CREATE TABLE public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email CITEXT,
  address TEXT,
  city TEXT,
  currency_code CHAR(3) NOT NULL DEFAULT 'USD',
  credit_limit NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (credit_limit >= 0),
  total_purchases NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  total_paid NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  outstanding_balance NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  oldest_due_date DATE,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_customers_tenant ON public.customers(tenant_id, is_active);
CREATE INDEX idx_customers_phone ON public.customers(tenant_id, phone);
CREATE INDEX idx_customers_debt ON public.customers(tenant_id, outstanding_balance DESC) WHERE outstanding_balance > 0;

CREATE TRIGGER trg_customers_updated_at
BEFORE UPDATE ON public.customers
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Sales
CREATE TABLE public.sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  cashier_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  invoice_number TEXT NOT NULL,
  status sale_status NOT NULL DEFAULT 'completed',
  currency_code CHAR(3) NOT NULL DEFAULT 'USD',
  subtotal NUMERIC(14,2) NOT NULL CHECK (subtotal >= 0),
  discount_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (discount_amount >= 0),
  discount_percent NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (discount_percent >= 0 AND discount_percent <= 100),
  tax_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (tax_amount >= 0),
  total_amount NUMERIC(14,2) NOT NULL CHECK (total_amount >= 0),
  cost_of_goods_sold NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (cost_of_goods_sold >= 0),
  amount_paid NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (amount_paid >= 0),
  balance_due NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (balance_due >= 0),
  refunded_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (refunded_amount >= 0),
  due_date DATE,
  notes TEXT,
  idempotency_key TEXT NOT NULL,
  sold_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, invoice_number),
  UNIQUE (tenant_id, idempotency_key)
);

CREATE INDEX idx_sales_tenant_date ON public.sales(tenant_id, sold_at DESC);
CREATE INDEX idx_sales_tenant_branch_date ON public.sales(tenant_id, branch_id, sold_at DESC);
CREATE INDEX idx_sales_customer ON public.sales(tenant_id, customer_id, sold_at DESC);

CREATE TRIGGER trg_sales_updated_at
BEFORE UPDATE ON public.sales
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Sale Line Items
CREATE TABLE public.sale_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  sale_id UUID NOT NULL REFERENCES public.sales(id) ON DELETE RESTRICT,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  product_name_snapshot TEXT NOT NULL,
  sku_snapshot TEXT NOT NULL,
  quantity NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
  returned_quantity NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (returned_quantity >= 0 AND returned_quantity <= quantity),
  unit_cost NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (unit_cost >= 0),
  unit_price NUMERIC(14,2) NOT NULL CHECK (unit_price >= 0),
  line_discount NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (line_discount >= 0),
  line_tax NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (line_tax >= 0),
  line_total NUMERIC(14,2) NOT NULL CHECK (line_total >= 0),
  currency_code CHAR(3) NOT NULL DEFAULT 'USD',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sale_items_sale ON public.sale_items(sale_id);
CREATE INDEX idx_sale_items_product ON public.sale_items(tenant_id, product_id);

-- 4. Invoices
CREATE TABLE public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  sale_id UUID NOT NULL UNIQUE REFERENCES public.sales(id) ON DELETE RESTRICT,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  invoice_number TEXT NOT NULL,
  currency_code CHAR(3) NOT NULL DEFAULT 'USD',
  total_amount NUMERIC(14,2) NOT NULL CHECK (total_amount >= 0),
  paid_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (paid_amount >= 0),
  balance_due NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (balance_due >= 0),
  due_date DATE,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, invoice_number)
);

CREATE INDEX idx_invoices_tenant ON public.invoices(tenant_id, issued_at DESC);

CREATE TRIGGER trg_invoices_updated_at
BEFORE UPDATE ON public.invoices
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Centralized Payments (Sales, Customer Collections, Supplier Disbursements, Expenses)
CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  direction payment_direction NOT NULL DEFAULT 'inbound',
  payment_method payment_method_type NOT NULL,
  provider_name TEXT,
  transaction_reference TEXT,
  payer_phone TEXT,
  status payment_status NOT NULL DEFAULT 'recorded',
  currency_code CHAR(3) NOT NULL DEFAULT 'USD',
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  sale_id UUID REFERENCES public.sales(id) ON DELETE RESTRICT,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  purchase_order_id UUID,
  expense_id UUID,
  notes TEXT,
  idempotency_key TEXT,
  recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reconciled_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reconciled_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, idempotency_key)
);

CREATE INDEX idx_payments_tenant_date ON public.payments(tenant_id, paid_at DESC);
CREATE INDEX idx_payments_method_status ON public.payments(tenant_id, payment_method, status);
CREATE INDEX idx_payments_sale ON public.payments(sale_id);
CREATE INDEX idx_payments_reference ON public.payments(tenant_id, transaction_reference) WHERE transaction_reference IS NOT NULL;

CREATE TRIGGER trg_payments_updated_at
BEFORE UPDATE ON public.payments
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Returns & Refunds
CREATE TABLE public.returns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  sale_id UUID NOT NULL REFERENCES public.sales(id) ON DELETE RESTRICT,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  return_number TEXT NOT NULL,
  reason TEXT NOT NULL,
  restock_items BOOLEAN NOT NULL DEFAULT TRUE,
  currency_code CHAR(3) NOT NULL DEFAULT 'USD',
  total_return_amount NUMERIC(14,2) NOT NULL CHECK (total_return_amount >= 0),
  processed_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, return_number)
);

CREATE TABLE public.return_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  return_id UUID NOT NULL REFERENCES public.returns(id) ON DELETE CASCADE,
  sale_item_id UUID NOT NULL REFERENCES public.sale_items(id) ON DELETE RESTRICT,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
  refund_amount NUMERIC(14,2) NOT NULL CHECK (refund_amount >= 0),
  restocked BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  sale_id UUID NOT NULL REFERENCES public.sales(id) ON DELETE RESTRICT,
  return_id UUID REFERENCES public.returns(id) ON DELETE SET NULL,
  payment_id UUID REFERENCES public.payments(id) ON DELETE SET NULL,
  payment_method payment_method_type NOT NULL,
  transaction_reference TEXT,
  currency_code CHAR(3) NOT NULL DEFAULT 'USD',
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  reason TEXT NOT NULL,
  processed_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_refunds_tenant ON public.refunds(tenant_id, created_at DESC);

-- 7. Customer Receivable Ledger Entries (Immutable)
CREATE TABLE public.customer_ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  entry_type ledger_entry_type NOT NULL,
  debit_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (debit_amount >= 0),
  credit_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (credit_amount >= 0),
  balance_after NUMERIC(14,2) NOT NULL,
  currency_code CHAR(3) NOT NULL DEFAULT 'USD',
  sale_id UUID REFERENCES public.sales(id) ON DELETE SET NULL,
  payment_id UUID REFERENCES public.payments(id) ON DELETE SET NULL,
  due_date DATE,
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_customer_ledger_customer ON public.customer_ledger_entries(tenant_id, customer_id, created_at DESC);

CREATE TRIGGER trg_customer_ledger_immutable
BEFORE UPDATE OR DELETE ON public.customer_ledger_entries
FOR EACH ROW EXECUTE FUNCTION public.prevent_immutable_ledger_mutation();
