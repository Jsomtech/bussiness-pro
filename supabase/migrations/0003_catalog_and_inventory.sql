-- =============================================================================
-- GANACSI PRO (J-SOM TECH) — MIGRATION 0003: PRODUCTS, SUPPLIERS & INVENTORY
-- =============================================================================

-- 1. Product Categories
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, name)
);

CREATE INDEX idx_categories_tenant ON public.categories(tenant_id);

CREATE TRIGGER trg_categories_updated_at
BEFORE UPDATE ON public.categories
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Units of Measure
CREATE TABLE public.units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  abbreviation TEXT NOT NULL,
  allow_decimal BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, abbreviation)
);

CREATE INDEX idx_units_tenant ON public.units(tenant_id);

CREATE TRIGGER trg_units_updated_at
BEFORE UPDATE ON public.units
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Suppliers
CREATE TABLE public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  contact_person TEXT,
  phone TEXT,
  email CITEXT,
  address TEXT,
  city TEXT,
  payment_terms_days INTEGER NOT NULL DEFAULT 0 CHECK (payment_terms_days >= 0),
  currency_code CHAR(3) NOT NULL DEFAULT 'USD',
  total_purchased NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  total_paid NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  outstanding_balance NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_suppliers_tenant ON public.suppliers(tenant_id, is_active);

CREATE TRIGGER trg_suppliers_updated_at
BEFORE UPDATE ON public.suppliers
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Products Catalog
CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  unit_id UUID REFERENCES public.units(id) ON DELETE SET NULL,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  sku TEXT NOT NULL,
  barcode TEXT,
  description TEXT,
  image_url TEXT,
  currency_code CHAR(3) NOT NULL DEFAULT 'USD',
  purchase_price NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (purchase_price >= 0),
  selling_price NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (selling_price >= 0),
  tax_rate NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (tax_rate >= 0 AND tax_rate <= 100),
  minimum_stock_level NUMERIC(14,3) NOT NULL DEFAULT 5 CHECK (minimum_stock_level >= 0),
  track_inventory BOOLEAN NOT NULL DEFAULT TRUE,
  status product_status NOT NULL DEFAULT 'active',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, sku)
);

CREATE INDEX idx_products_tenant_status ON public.products(tenant_id, status);
CREATE INDEX idx_products_tenant_barcode ON public.products(tenant_id, barcode) WHERE barcode IS NOT NULL;
CREATE INDEX idx_products_tenant_category ON public.products(tenant_id, category_id);
CREATE INDEX idx_products_tenant_name ON public.products(tenant_id, name);

CREATE TRIGGER trg_products_updated_at
BEFORE UPDATE ON public.products
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Stock Locations (1+ per Branch: Shop Floor, Backroom Warehouse, etc.)
CREATE TABLE public.stock_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Main Store',
  is_default BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, branch_id, name)
);

CREATE INDEX idx_stock_locations_branch ON public.stock_locations(tenant_id, branch_id);

CREATE TRIGGER trg_stock_locations_updated_at
BEFORE UPDATE ON public.stock_locations
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Inventory Balances (Cached Reconcilable Snapshot per Branch & Product)
CREATE TABLE public.inventory_balances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  stock_location_id UUID REFERENCES public.stock_locations(id) ON DELETE SET NULL,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  quantity_on_hand NUMERIC(14,3) NOT NULL DEFAULT 0,
  reserved_quantity NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
  average_unit_cost NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (average_unit_cost >= 0),
  currency_code CHAR(3) NOT NULL DEFAULT 'USD',
  last_movement_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, branch_id, product_id)
);

CREATE INDEX idx_inventory_balances_tenant_branch ON public.inventory_balances(tenant_id, branch_id);
CREATE INDEX idx_inventory_balances_product ON public.inventory_balances(tenant_id, product_id);

CREATE TRIGGER trg_inventory_balances_updated_at
BEFORE UPDATE ON public.inventory_balances
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. Stock Movements Ledger (Immutable Source of Truth — Never Silently Edited)
CREATE TABLE public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  stock_location_id UUID REFERENCES public.stock_locations(id) ON DELETE SET NULL,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  movement_type stock_movement_type NOT NULL,
  quantity_delta NUMERIC(14,3) NOT NULL CHECK (quantity_delta <> 0),
  quantity_before NUMERIC(14,3) NOT NULL,
  quantity_after NUMERIC(14,3) NOT NULL,
  unit_cost NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (unit_cost >= 0),
  currency_code CHAR(3) NOT NULL DEFAULT 'USD',
  reference_type TEXT,
  reference_id UUID,
  counterparty_branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  idempotency_key TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, idempotency_key)
);

CREATE INDEX idx_stock_movements_tenant_branch ON public.stock_movements(tenant_id, branch_id, created_at DESC);
CREATE INDEX idx_stock_movements_product ON public.stock_movements(tenant_id, product_id, created_at DESC);

-- Prevent silent modification or deletion of historical stock movements
CREATE OR REPLACE FUNCTION public.prevent_immutable_ledger_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Historical ledger records are immutable and cannot be modified or deleted. Record an explicit reversal or adjustment instead.';
END;
$$;

CREATE TRIGGER trg_stock_movements_immutable
BEFORE UPDATE OR DELETE ON public.stock_movements
FOR EACH ROW EXECUTE FUNCTION public.prevent_immutable_ledger_mutation();

-- 8. Stock Counts (Physical Inventory Audits)
CREATE TABLE public.stock_counts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  count_number TEXT NOT NULL,
  status stock_count_status NOT NULL DEFAULT 'draft',
  notes TEXT,
  counted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, count_number)
);

CREATE TABLE public.stock_count_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  stock_count_id UUID NOT NULL REFERENCES public.stock_counts(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  expected_quantity NUMERIC(14,3) NOT NULL,
  counted_quantity NUMERIC(14,3) NOT NULL,
  variance_quantity NUMERIC(14,3) GENERATED ALWAYS AS (counted_quantity - expected_quantity) STORED,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (stock_count_id, product_id)
);
