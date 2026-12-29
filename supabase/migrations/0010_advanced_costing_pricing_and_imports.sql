-- =============================================================================
-- GANACSI PRO (J-SOM TECH) — MIGRATION 0010:
-- ADVANCED PRODUCT COSTING, MULTI-UNIT PACKAGING, SMART PRICING & BULK IMPORTS
-- =============================================================================

-- 1. Inventory Valuation Method on Tenant Settings (Weighted Average default, FIFO option)
ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS inventory_valuation_method TEXT NOT NULL DEFAULT 'weighted_average'
  CHECK (inventory_valuation_method IN ('weighted_average', 'fifo'));

-- 2. Extend Products with Packaging Hierarchy, Landed Cost Snapshots & Smart Pricing Controls
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS purchase_package_unit TEXT NOT NULL DEFAULT 'carton',
  ADD COLUMN IF NOT EXISTS selling_package_unit TEXT NOT NULL DEFAULT 'dozen',
  ADD COLUMN IF NOT EXISTS base_unit_name TEXT NOT NULL DEFAULT 'piece',
  ADD COLUMN IF NOT EXISTS dozens_per_carton NUMERIC(14,4) NOT NULL DEFAULT 1 CHECK (dozens_per_carton > 0),
  ADD COLUMN IF NOT EXISTS pieces_per_dozen NUMERIC(14,4) NOT NULL DEFAULT 12 CHECK (pieces_per_dozen > 0),
  ADD COLUMN IF NOT EXISTS pricing_method TEXT NOT NULL DEFAULT 'fixed_profit'
    CHECK (pricing_method IN ('fixed_profit', 'markup_percent', 'margin_percent', 'manual')),
  ADD COLUMN IF NOT EXISTS desired_profit_value NUMERIC(14,4) NOT NULL DEFAULT 0 CHECK (desired_profit_value >= 0),
  ADD COLUMN IF NOT EXISTS recommended_selling_price NUMERIC(14,4) NOT NULL DEFAULT 0 CHECK (recommended_selling_price >= 0),
  ADD COLUMN IF NOT EXISTS standard_selling_price NUMERIC(14,4) NOT NULL DEFAULT 0 CHECK (standard_selling_price >= 0),
  ADD COLUMN IF NOT EXISTS minimum_selling_price NUMERIC(14,4) NOT NULL DEFAULT 0 CHECK (minimum_selling_price >= 0),
  ADD COLUMN IF NOT EXISTS last_selling_price NUMERIC(14,4) NOT NULL DEFAULT 0 CHECK (last_selling_price >= 0),
  ADD COLUMN IF NOT EXISTS latest_landed_cost_per_carton NUMERIC(14,4) NOT NULL DEFAULT 0 CHECK (latest_landed_cost_per_carton >= 0),
  ADD COLUMN IF NOT EXISTS latest_landed_cost_per_dozen NUMERIC(14,4) NOT NULL DEFAULT 0 CHECK (latest_landed_cost_per_dozen >= 0),
  ADD COLUMN IF NOT EXISTS latest_landed_cost_per_piece NUMERIC(14,4) NOT NULL DEFAULT 0 CHECK (latest_landed_cost_per_piece >= 0);

-- Sync existing products standard_selling_price with selling_price
UPDATE public.products
SET standard_selling_price = selling_price,
    recommended_selling_price = CASE WHEN recommended_selling_price = 0 THEN selling_price ELSE recommended_selling_price END
WHERE standard_selling_price = 0 AND selling_price > 0;

-- 3. Granular Permission for Minimum/Last Selling Price Override
INSERT INTO public.permissions (code, module, description_en, description_so)
VALUES (
  'sales.override_min_price',
  'sales',
  'Authorize sales below the configured minimum or last selling price',
  'Ansixi iibka ka hooseeya qiimaha ugu yar (Minimum / Last Price)'
)
ON CONFLICT (code) DO NOTHING;

-- Grant override permission ONLY to owner and manager system role templates (NOT cashiers)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code = 'sales.override_min_price'
WHERE r.tenant_id IS NULL AND r.code IN ('owner', 'manager')
ON CONFLICT DO NOTHING;

-- 4. Batch-Level Product Cost History (Preserves Every Historical Purchase Batch)
CREATE TABLE IF NOT EXISTS public.product_cost_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  purchase_order_id UUID REFERENCES public.purchase_orders(id) ON DELETE SET NULL,
  batch_reference TEXT NOT NULL,
  purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
  currency_code CHAR(3) NOT NULL DEFAULT 'USD',
  purchase_package_unit TEXT NOT NULL DEFAULT 'carton',
  selling_package_unit TEXT NOT NULL DEFAULT 'dozen',
  cartons_purchased NUMERIC(14,4) NOT NULL CHECK (cartons_purchased > 0),
  dozens_per_carton NUMERIC(14,4) NOT NULL DEFAULT 1 CHECK (dozens_per_carton > 0),
  pieces_per_dozen NUMERIC(14,4) NOT NULL DEFAULT 12 CHECK (pieces_per_dozen > 0),
  total_selling_units NUMERIC(14,4) NOT NULL CHECK (total_selling_units > 0),
  remaining_selling_units NUMERIC(14,4) NOT NULL CHECK (remaining_selling_units >= 0),
  purchase_price_per_carton NUMERIC(14,4) NOT NULL DEFAULT 0 CHECK (purchase_price_per_carton >= 0),
  loading_fee_per_carton NUMERIC(14,4) NOT NULL DEFAULT 0 CHECK (loading_fee_per_carton >= 0),
  transportation_cost NUMERIC(14,4) NOT NULL DEFAULT 0 CHECK (transportation_cost >= 0),
  shipping_cost NUMERIC(14,4) NOT NULL DEFAULT 0 CHECK (shipping_cost >= 0),
  customs_cost NUMERIC(14,4) NOT NULL DEFAULT 0 CHECK (customs_cost >= 0),
  warehouse_handling_cost NUMERIC(14,4) NOT NULL DEFAULT 0 CHECK (warehouse_handling_cost >= 0),
  other_additional_cost NUMERIC(14,4) NOT NULL DEFAULT 0 CHECK (other_additional_cost >= 0),
  allocation_method TEXT NOT NULL DEFAULT 'per_carton'
    CHECK (allocation_method IN ('per_carton', 'equal_per_carton', 'proportional_by_value', 'manual')),
  total_purchase_cost NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_additional_cost NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_landed_cost NUMERIC(14,2) NOT NULL DEFAULT 0,
  cost_per_carton NUMERIC(14,4) NOT NULL DEFAULT 0,
  cost_per_dozen NUMERIC(14,4) NOT NULL DEFAULT 0,
  cost_per_piece NUMERIC(14,4) NOT NULL DEFAULT 0,
  selling_price_snapshot NUMERIC(14,4) NOT NULL DEFAULT 0,
  minimum_selling_price_snapshot NUMERIC(14,4) NOT NULL DEFAULT 0,
  notes TEXT,
  idempotency_key TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_cost_batches_product ON public.product_cost_batches(tenant_id, product_id, purchase_date DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cost_batches_fifo ON public.product_cost_batches(tenant_id, branch_id, product_id, created_at ASC) WHERE remaining_selling_units > 0;

-- Prevent silent deletion of historical purchase cost batches (remaining_selling_units may decrement for FIFO)
CREATE OR REPLACE FUNCTION public.prevent_cost_batch_deletion()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Historical product cost batches cannot be deleted.';
END;
$$;

DROP TRIGGER IF EXISTS trg_cost_batches_no_delete ON public.product_cost_batches;
CREATE TRIGGER trg_cost_batches_no_delete
BEFORE DELETE ON public.product_cost_batches
FOR EACH ROW EXECUTE FUNCTION public.prevent_cost_batch_deletion();

-- 5. Bulk Product Import Audit Jobs (Idempotent Excel / CSV / Word Import Tracker)
CREATE TABLE IF NOT EXISTS public.product_import_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  file_name TEXT NOT NULL,
  file_format TEXT NOT NULL CHECK (file_format IN ('xlsx', 'csv', 'docx')),
  total_rows INTEGER NOT NULL DEFAULT 0,
  imported_count INTEGER NOT NULL DEFAULT 0,
  skipped_count INTEGER NOT NULL DEFAULT 0,
  error_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'partial', 'failed')),
  summary_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key TEXT NOT NULL,
  imported_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_import_jobs_tenant ON public.product_import_jobs(tenant_id, created_at DESC);

-- 6. Row-Level Security on New Tables
ALTER TABLE public.product_cost_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_import_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY cost_batches_select ON public.product_cost_batches
  FOR SELECT USING (public.auth_user_can_access_branch(tenant_id, branch_id));

CREATE POLICY cost_batches_insert ON public.product_cost_batches
  FOR INSERT WITH CHECK (
    (public.auth_user_has_permission(tenant_id, 'purchases.manage') OR public.auth_user_has_permission(tenant_id, 'inventory.manage'))
    AND public.auth_user_can_access_branch(tenant_id, branch_id)
  );

CREATE POLICY import_jobs_select ON public.product_import_jobs
  FOR SELECT USING (public.is_active_tenant_member(tenant_id));

CREATE POLICY import_jobs_insert ON public.product_import_jobs
  FOR INSERT WITH CHECK (
    public.auth_user_has_permission(tenant_id, 'inventory.manage')
    AND public.auth_user_can_access_branch(tenant_id, branch_id)
  );

-- 7. Atomic Landed Cost Purchase & Inventory Update RPC (Idempotent, Server-Recalculated)
CREATE OR REPLACE FUNCTION public.record_landed_cost_purchase(
  p_tenant_id UUID,
  p_branch_id UUID,
  p_supplier_id UUID,
  p_purchase_date DATE,
  p_reference_number TEXT,
  p_currency CHAR(3),
  p_allocation_method TEXT,
  p_items JSONB,
  p_notes TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_idem TEXT := COALESCE(NULLIF(trim(p_idempotency_key), ''), gen_random_uuid()::text);
  v_existing RECORD;
  v_po_id UUID;
  v_po_number TEXT;
  v_item JSONB;
  v_product RECORD;
  v_cartons NUMERIC(14,4);
  v_dozens_per_carton NUMERIC(14,4);
  v_pieces_per_dozen NUMERIC(14,4);
  v_total_selling_units NUMERIC(14,4);
  v_price_per_carton NUMERIC(14,4);
  v_loading_per_carton NUMERIC(14,4);
  v_transport NUMERIC(14,4);
  v_shipping NUMERIC(14,4);
  v_customs NUMERIC(14,4);
  v_warehouse NUMERIC(14,4);
  v_other NUMERIC(14,4);
  v_total_purchase NUMERIC(14,2);
  v_total_additional NUMERIC(14,2);
  v_total_landed NUMERIC(14,2);
  v_cost_carton NUMERIC(14,4);
  v_cost_dozen NUMERIC(14,4);
  v_cost_piece NUMERIC(14,4);
  v_po_total NUMERIC(14,2) := 0;
  v_inv RECORD;
  v_qty_before NUMERIC(14,3);
  v_qty_after NUMERIC(14,3);
  v_new_avg_cost NUMERIC(14,2);
  v_sup_balance NUMERIC(14,2);
  v_batch_ids UUID[] := '{}';
  v_batch_id UUID;
BEGIN
  IF v_user_id IS NULL OR NOT public.auth_user_has_permission(p_tenant_id, 'purchases.manage') THEN
    RAISE EXCEPTION 'Forbidden: missing purchases.manage permission.';
  END IF;

  IF NOT public.auth_user_can_access_branch(p_tenant_id, p_branch_id) THEN
    RAISE EXCEPTION 'Forbidden: unauthorized branch.';
  END IF;

  -- Idempotency check prevents duplicate stock additions on retries
  SELECT id, batch_reference INTO v_existing
  FROM public.product_cost_batches
  WHERE tenant_id = p_tenant_id AND idempotency_key = v_idem
  LIMIT 1;

  IF v_existing.id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'batch_reference', v_existing.batch_reference,
      'idempotent_replay', TRUE
    );
  END IF;

  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'At least one product line is required.';
  END IF;

  v_po_number := COALESCE(NULLIF(trim(p_reference_number), ''), 'LCP-' || floor(extract(epoch FROM NOW()))::text);

  IF p_supplier_id IS NOT NULL THEN
    INSERT INTO public.purchase_orders (
      tenant_id, branch_id, supplier_id, po_number, supplier_invoice_number,
      status, currency_code, subtotal, total_amount, balance_due, notes, created_by
    )
    VALUES (
      p_tenant_id, p_branch_id, p_supplier_id, v_po_number, p_reference_number,
      'received', COALESCE(p_currency, 'USD'), 0, 0, 0, p_notes, v_user_id
    )
    RETURNING id INTO v_po_id;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item->>'product_id')::uuid AND tenant_id = p_tenant_id
    FOR UPDATE;

    IF v_product.id IS NULL THEN
      RAISE EXCEPTION 'Product does not belong to this workspace.';
    END IF;

    v_cartons := GREATEST(0.0001, (v_item->>'cartons_purchased')::numeric);
    v_dozens_per_carton := GREATEST(0.0001, COALESCE((v_item->>'dozens_per_carton')::numeric, v_product.dozens_per_carton, 1));
    v_pieces_per_dozen := GREATEST(0.0001, COALESCE((v_item->>'pieces_per_dozen')::numeric, v_product.pieces_per_dozen, 12));
    v_total_selling_units := round(v_cartons * v_dozens_per_carton, 4);

    v_price_per_carton := GREATEST(0, COALESCE((v_item->>'purchase_price_per_carton')::numeric, 0));
    v_loading_per_carton := GREATEST(0, COALESCE((v_item->>'loading_fee_per_carton')::numeric, 0));
    v_transport := GREATEST(0, COALESCE((v_item->>'transportation_cost')::numeric, 0));
    v_shipping := GREATEST(0, COALESCE((v_item->>'shipping_cost')::numeric, 0));
    v_customs := GREATEST(0, COALESCE((v_item->>'customs_cost')::numeric, 0));
    v_warehouse := GREATEST(0, COALESCE((v_item->>'warehouse_handling_cost')::numeric, 0));
    v_other := GREATEST(0, COALESCE((v_item->>'other_additional_cost')::numeric, 0));

    -- Server-side authoritative landed cost recalculation (never trust client totals)
    v_total_purchase := round(v_cartons * v_price_per_carton, 2);
    v_total_additional := round((v_cartons * v_loading_per_carton) + v_transport + v_shipping + v_customs + v_warehouse + v_other, 2);
    v_total_landed := round(v_total_purchase + v_total_additional, 2);

    v_cost_carton := round(v_total_landed / v_cartons, 4);
    v_cost_dozen := round(v_cost_carton / v_dozens_per_carton, 4);
    v_cost_piece := round(v_cost_dozen / v_pieces_per_dozen, 4);

    INSERT INTO public.product_cost_batches (
      tenant_id, branch_id, product_id, supplier_id, purchase_order_id,
      batch_reference, purchase_date, currency_code,
      purchase_package_unit, selling_package_unit,
      cartons_purchased, dozens_per_carton, pieces_per_dozen,
      total_selling_units, remaining_selling_units,
      purchase_price_per_carton, loading_fee_per_carton,
      transportation_cost, shipping_cost, customs_cost, warehouse_handling_cost, other_additional_cost,
      allocation_method, total_purchase_cost, total_additional_cost, total_landed_cost,
      cost_per_carton, cost_per_dozen, cost_per_piece,
      selling_price_snapshot, minimum_selling_price_snapshot,
      notes, idempotency_key, created_by
    )
    VALUES (
      p_tenant_id, p_branch_id, v_product.id, p_supplier_id, v_po_id,
      v_po_number, COALESCE(p_purchase_date, CURRENT_DATE), COALESCE(p_currency, 'USD'),
      COALESCE(v_item->>'purchase_package_unit', v_product.purchase_package_unit, 'carton'),
      COALESCE(v_item->>'selling_package_unit', v_product.selling_package_unit, 'dozen'),
      v_cartons, v_dozens_per_carton, v_pieces_per_dozen,
      v_total_selling_units, v_total_selling_units,
      v_price_per_carton, v_loading_per_carton,
      v_transport, v_shipping, v_customs, v_warehouse, v_other,
      COALESCE(p_allocation_method, 'per_carton'), v_total_purchase, v_total_additional, v_total_landed,
      v_cost_carton, v_cost_dozen, v_cost_piece,
      COALESCE((v_item->>'selling_price')::numeric, v_product.selling_price),
      COALESCE((v_item->>'minimum_selling_price')::numeric, v_product.minimum_selling_price),
      p_notes,
      CASE WHEN array_length(v_batch_ids, 1) IS NULL THEN v_idem ELSE v_idem || '-' || array_length(v_batch_ids, 1)::text END,
      v_user_id
    )
    RETURNING id INTO v_batch_id;

    v_batch_ids := array_append(v_batch_ids, v_batch_id);

    IF v_po_id IS NOT NULL THEN
      INSERT INTO public.purchase_order_items (
        tenant_id, purchase_order_id, product_id, ordered_quantity, received_quantity, unit_cost, line_total, currency_code
      )
      VALUES (
        p_tenant_id, v_po_id, v_product.id, v_total_selling_units, v_total_selling_units,
        round(v_cost_dozen, 2), v_total_landed, COALESCE(p_currency, 'USD')
      );
    END IF;

    -- Update inventory balance with weighted average landed unit cost
    SELECT * INTO v_inv
    FROM public.inventory_balances
    WHERE tenant_id = p_tenant_id AND branch_id = p_branch_id AND product_id = v_product.id
    FOR UPDATE;

    v_qty_before := COALESCE(v_inv.quantity_on_hand, 0);
    v_qty_after := round(v_qty_before + v_total_selling_units, 3);

    IF v_qty_before > 0 AND v_qty_after > 0 THEN
      v_new_avg_cost := round(((v_qty_before * v_inv.average_unit_cost) + v_total_landed) / v_qty_after, 2);
    ELSE
      v_new_avg_cost := round(v_cost_dozen, 2);
    END IF;

    IF v_inv.id IS NULL THEN
      INSERT INTO public.inventory_balances (
        tenant_id, branch_id, product_id, quantity_on_hand, average_unit_cost, currency_code, last_movement_at
      )
      VALUES (p_tenant_id, p_branch_id, v_product.id, v_qty_after, v_new_avg_cost, COALESCE(p_currency, 'USD'), NOW());
    ELSE
      UPDATE public.inventory_balances
      SET quantity_on_hand = v_qty_after, average_unit_cost = v_new_avg_cost, last_movement_at = NOW()
      WHERE id = v_inv.id;
    END IF;

    INSERT INTO public.stock_movements (
      tenant_id, branch_id, product_id, movement_type, quantity_delta,
      quantity_before, quantity_after, unit_cost, currency_code,
      reference_type, reference_id, reason, created_by
    )
    VALUES (
      p_tenant_id, p_branch_id, v_product.id, 'purchase_receipt', v_total_selling_units,
      v_qty_before, v_qty_after, round(v_cost_dozen, 2), COALESCE(p_currency, 'USD'),
      'cost_batch', v_batch_id, 'Landed Cost Purchase ' || v_po_number, v_user_id
    );

    -- Update product latest cost snapshots and optional new smart pricing
    UPDATE public.products
    SET purchase_price = round(v_cost_dozen, 2),
        dozens_per_carton = v_dozens_per_carton,
        pieces_per_dozen = v_pieces_per_dozen,
        latest_landed_cost_per_carton = v_cost_carton,
        latest_landed_cost_per_dozen = v_cost_dozen,
        latest_landed_cost_per_piece = v_cost_piece,
        selling_price = COALESCE(NULLIF((v_item->>'selling_price')::numeric, 0), selling_price),
        standard_selling_price = COALESCE(NULLIF((v_item->>'selling_price')::numeric, 0), standard_selling_price),
        recommended_selling_price = COALESCE(NULLIF((v_item->>'recommended_selling_price')::numeric, 0), recommended_selling_price),
        minimum_selling_price = COALESCE((v_item->>'minimum_selling_price')::numeric, minimum_selling_price),
        last_selling_price = COALESCE((v_item->>'last_selling_price')::numeric, last_selling_price)
    WHERE id = v_product.id AND tenant_id = p_tenant_id;

    v_po_total := round(v_po_total + v_total_landed, 2);
  END LOOP;

  IF v_po_id IS NOT NULL THEN
    UPDATE public.purchase_orders
    SET subtotal = v_po_total, total_amount = v_po_total, balance_due = v_po_total
    WHERE id = v_po_id;

    UPDATE public.suppliers
    SET total_purchased = total_purchased + v_po_total,
        outstanding_balance = outstanding_balance + v_po_total
    WHERE id = p_supplier_id AND tenant_id = p_tenant_id
    RETURNING outstanding_balance INTO v_sup_balance;

    INSERT INTO public.supplier_ledger_entries (
      tenant_id, branch_id, supplier_id, entry_type, debit_amount, credit_amount,
      balance_after, currency_code, purchase_order_id, notes, created_by
    )
    VALUES (
      p_tenant_id, p_branch_id, p_supplier_id, 'purchase_invoice', v_po_total, 0,
      COALESCE(v_sup_balance, v_po_total), COALESCE(p_currency, 'USD'), v_po_id,
      'Landed cost purchase ' || v_po_number, v_user_id
    );
  END IF;

  INSERT INTO public.audit_logs (
    tenant_id, branch_id, actor_user_id, action, entity_type, entity_id, metadata
  )
  VALUES (
    p_tenant_id, p_branch_id, v_user_id, 'purchase.landed_cost_recorded', 'product_cost_batches', v_po_number,
    jsonb_build_object('po_number', v_po_number, 'total_landed_cost', v_po_total, 'batches', array_length(v_batch_ids, 1))
  );

  RETURN jsonb_build_object(
    'purchase_order_id', v_po_id,
    'batch_reference', v_po_number,
    'total_landed_cost', v_po_total,
    'batch_count', array_length(v_batch_ids, 1),
    'idempotent_replay', FALSE
  );
END;
$$;

-- 8. Harden complete_pos_sale to Enforce Minimum / Last Selling Price Control in PostgreSQL
CREATE OR REPLACE FUNCTION public.enforce_pos_minimum_price()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prod RECORD;
  v_effective_unit_price NUMERIC(14,4);
  v_floor NUMERIC(14,4);
BEGIN
  SELECT minimum_selling_price, last_selling_price, name
  INTO v_prod
  FROM public.products
  WHERE id = NEW.product_id AND tenant_id = NEW.tenant_id;

  IF v_prod IS NULL THEN
    RETURN NEW;
  END IF;

  v_floor := GREATEST(COALESCE(v_prod.minimum_selling_price, 0), COALESCE(v_prod.last_selling_price, 0));
  IF v_floor > 0 AND NEW.quantity > 0 THEN
    v_effective_unit_price := round(NEW.line_total / NEW.quantity, 4);
    IF v_effective_unit_price < v_floor THEN
      IF NOT public.auth_user_has_permission(NEW.tenant_id, 'sales.override_min_price') THEN
        RAISE EXCEPTION 'Blocked: Selling price (%) for "%" is below the authorized minimum selling price (%). Owner or Manager override is required.',
          v_effective_unit_price, v_prod.name, v_floor;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sale_items_enforce_min_price ON public.sale_items;
CREATE TRIGGER trg_sale_items_enforce_min_price
BEFORE INSERT ON public.sale_items
FOR EACH ROW EXECUTE FUNCTION public.enforce_pos_minimum_price();
