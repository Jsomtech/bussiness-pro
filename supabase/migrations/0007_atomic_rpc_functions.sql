-- =============================================================================
-- GANACSI PRO (J-SOM TECH) — MIGRATION 0007: AUTHORIZATION HELPERS & ATOMIC RPCs
-- =============================================================================

-- 1. Authorization & Tenant/Branch Helper Functions (Used by RLS & RPCs)
CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_active = TRUE
      AND p.platform_role IN ('platform_admin', 'platform_owner', 'platform_support')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_active_tenant_member(p_tenant_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tenant_memberships tm
    WHERE tm.tenant_id = p_tenant_id
      AND tm.user_id = auth.uid()
      AND tm.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.auth_user_can_access_branch(p_tenant_id UUID, p_branch_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tenant_memberships tm
    WHERE tm.tenant_id = p_tenant_id
      AND tm.user_id = auth.uid()
      AND tm.status = 'active'
      AND (
        tm.can_access_all_branches = TRUE
        OR tm.role_code IN ('owner', 'manager', 'accountant', 'auditor')
        OR p_branch_id IS NULL
        OR p_branch_id = tm.default_branch_id
        OR p_branch_id = ANY(tm.allowed_branch_ids)
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.auth_user_has_permission(p_tenant_id UUID, p_permission_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tenant_memberships tm
    LEFT JOIN public.role_permissions rp ON rp.role_id = tm.role_id
    LEFT JOIN public.permissions perm ON perm.id = rp.permission_id
    WHERE tm.tenant_id = p_tenant_id
      AND tm.user_id = auth.uid()
      AND tm.status = 'active'
      AND (
        tm.role_code = 'owner'
        OR perm.code = p_permission_code
      )
  );
$$;

-- 2. Atomic Workspace Onboarding Bootstrap
CREATE OR REPLACE FUNCTION public.bootstrap_new_tenant(
  p_business_name TEXT,
  p_slug TEXT,
  p_category TEXT,
  p_country_code CHAR(2),
  p_city TEXT,
  p_address TEXT,
  p_phone TEXT,
  p_email TEXT,
  p_currency CHAR(3),
  p_language TEXT,
  p_first_branch_name TEXT DEFAULT 'Xarunta Dhexe (Main Branch)',
  p_plan_code TEXT DEFAULT 'growth'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_tenant_id UUID;
  v_branch_id UUID;
  v_location_id UUID;
  v_owner_role_id UUID;
  v_plan_id UUID;
  v_plan_price NUMERIC(14,2);
  v_trial_days INTEGER;
  v_sub_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to create a business workspace.';
  END IF;

  SELECT id INTO v_owner_role_id
  FROM public.roles
  WHERE tenant_id IS NULL AND code = 'owner'
  LIMIT 1;

  IF v_owner_role_id IS NULL THEN
    RAISE EXCEPTION 'System owner role template is missing. Run seed migration 0009.';
  END IF;

  SELECT id, monthly_price, trial_days
  INTO v_plan_id, v_plan_price, v_trial_days
  FROM public.subscription_plans
  WHERE code = COALESCE(NULLIF(p_plan_code, ''), 'growth')
  LIMIT 1;

  INSERT INTO public.tenants (
    name, slug, business_category, owner_user_id, country_code, city,
    address, phone, email, default_currency, default_language, status, onboarding_step
  )
  VALUES (
    trim(p_business_name), lower(trim(p_slug)), COALESCE(p_category, 'retail_shop'),
    v_user_id, COALESCE(p_country_code, 'SO'), COALESCE(p_city, 'Baidoa'),
    p_address, p_phone, p_email, COALESCE(p_currency, 'USD'),
    COALESCE(p_language, 'so'), 'trial', 7
  )
  RETURNING id INTO v_tenant_id;

  INSERT INTO public.tenant_settings (tenant_id, supported_currencies)
  VALUES (v_tenant_id, ARRAY[COALESCE(p_currency, 'USD'), 'SOS']);

  INSERT INTO public.branches (tenant_id, name, code, city, address, phone, manager_user_id, is_main)
  VALUES (v_tenant_id, COALESCE(NULLIF(trim(p_first_branch_name), ''), 'Main Branch'), 'MAIN', p_city, p_address, p_phone, v_user_id, TRUE)
  RETURNING id INTO v_branch_id;

  INSERT INTO public.stock_locations (tenant_id, branch_id, name, is_default)
  VALUES (v_tenant_id, v_branch_id, 'Main Store', TRUE)
  RETURNING id INTO v_location_id;

  INSERT INTO public.tenant_memberships (
    tenant_id, user_id, role_id, role_code, default_branch_id,
    can_access_all_branches, allowed_branch_ids, status
  )
  VALUES (
    v_tenant_id, v_user_id, v_owner_role_id, 'owner', v_branch_id,
    TRUE, ARRAY[v_branch_id], 'active'
  );

  UPDATE public.profiles
  SET default_tenant_id = COALESCE(default_tenant_id, v_tenant_id),
      preferred_language = COALESCE(p_language, preferred_language)
  WHERE id = v_user_id;

  -- Seed standard units
  INSERT INTO public.units (tenant_id, name, abbreviation, allow_decimal)
  VALUES
    (v_tenant_id, 'Piece / Xabbad', 'pcs', FALSE),
    (v_tenant_id, 'Kilogram / Kiilo', 'kg', TRUE),
    (v_tenant_id, 'Box / Kartoon', 'box', FALSE),
    (v_tenant_id, 'Liter / Liitar', 'L', TRUE),
    (v_tenant_id, 'Sack / Jawaan', 'bag', FALSE);

  -- Seed standard categories
  INSERT INTO public.categories (tenant_id, name, description)
  VALUES
    (v_tenant_id, 'Raashin & Cunto (Groceries)', 'Daily staple foods and beverages'),
    (v_tenant_id, 'Qalabka Korontada (Electronics)', 'Devices, accessories, and electrical items'),
    (v_tenant_id, 'Dhar & Kabo (Apparel)', 'Clothing, textiles, and footwear'),
    (v_tenant_id, 'Daawo & Caafimaad (Pharmacy)', 'Health and personal care products'),
    (v_tenant_id, 'Guud (General)', 'General merchandise');

  -- Seed required expense categories (Section 14)
  INSERT INTO public.expense_categories (tenant_id, code, name_en, name_so, is_system)
  VALUES
    (v_tenant_id, 'rent', 'Rent', 'Kiro', TRUE),
    (v_tenant_id, 'electricity', 'Electricity', 'Koronto', TRUE),
    (v_tenant_id, 'internet', 'Internet', 'Internet & Isgaarsiin', TRUE),
    (v_tenant_id, 'transportation', 'Transportation', 'Gaadiid & Xamuul', TRUE),
    (v_tenant_id, 'salaries', 'Salaries', 'Mushahar', TRUE),
    (v_tenant_id, 'maintenance', 'Maintenance', 'Dayactir', TRUE),
    (v_tenant_id, 'marketing', 'Marketing', 'Suuqgeyn', TRUE),
    (v_tenant_id, 'supplies', 'Supplies', 'Agabka Xafiiska & Dukaanka', TRUE),
    (v_tenant_id, 'other', 'Other', 'Kharashyo Kale', TRUE);

  -- Provision Trial Subscription
  IF v_plan_id IS NOT NULL THEN
    INSERT INTO public.subscriptions (
      tenant_id, plan_id, billing_interval, status, currency_code, unit_price,
      trial_starts_at, trial_ends_at, current_period_start, current_period_end
    )
    VALUES (
      v_tenant_id, v_plan_id, 'monthly', 'trialing', 'USD', v_plan_price,
      NOW(), NOW() + (v_trial_days || ' days')::INTERVAL,
      NOW(), NOW() + (v_trial_days || ' days')::INTERVAL
    )
    RETURNING id INTO v_sub_id;

    INSERT INTO public.billing_events (
      tenant_id, subscription_id, plan_id, invoice_number, event_type,
      billing_interval, currency_code, amount, payment_status, period_start, period_end, notes
    )
    VALUES (
      v_tenant_id, v_sub_id, v_plan_id,
      'SUB-' || upper(substr(replace(v_tenant_id::text, '-', ''), 1, 8)) || '-001',
      'trial_started', 'monthly', 'USD', 0.00, 'waived',
      NOW(), NOW() + (v_trial_days || ' days')::INTERVAL,
      'Free trial initialized during workspace onboarding'
    );
  END IF;

  INSERT INTO public.audit_logs (tenant_id, branch_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata)
  VALUES (
    v_tenant_id, v_branch_id, v_user_id, 'owner', 'tenant.created', 'tenants', v_tenant_id::text,
    jsonb_build_object('name', p_business_name, 'city', p_city, 'currency', p_currency)
  );

  RETURN jsonb_build_object(
    'tenant_id', v_tenant_id,
    'branch_id', v_branch_id,
    'stock_location_id', v_location_id
  );
END;
$$;

-- 3. Atomic POS Sale Checkout Function
-- Guarantees: exact invoice numbering, idempotency, single stock deduction, COGS snapshot, customer debt ledger, notifications & audit trail.
CREATE OR REPLACE FUNCTION public.complete_pos_sale(
  p_tenant_id UUID,
  p_branch_id UUID,
  p_customer_id UUID,
  p_items JSONB,
  p_payments JSONB,
  p_discount_amount NUMERIC(14,2) DEFAULT 0.00,
  p_tax_amount NUMERIC(14,2) DEFAULT 0.00,
  p_due_date DATE DEFAULT NULL,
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
  v_existing_sale RECORD;
  v_tenant RECORD;
  v_settings RECORD;
  v_invoice_num TEXT;
  v_seq BIGINT;
  v_sale_id UUID;
  v_subtotal NUMERIC(14,2) := 0.00;
  v_cogs NUMERIC(14,2) := 0.00;
  v_total NUMERIC(14,2) := 0.00;
  v_paid NUMERIC(14,2) := 0.00;
  v_balance_due NUMERIC(14,2) := 0.00;
  v_discount_pct NUMERIC(5,2) := 0.00;
  v_sale_status sale_status;
  v_item JSONB;
  v_pay JSONB;
  v_product RECORD;
  v_inv RECORD;
  v_qty NUMERIC(14,3);
  v_unit_price NUMERIC(14,2);
  v_line_discount NUMERIC(14,2);
  v_line_total NUMERIC(14,2);
  v_qty_before NUMERIC(14,3);
  v_qty_after NUMERIC(14,3);
  v_unit_cost NUMERIC(14,2);
  v_cust_balance NUMERIC(14,2);
  v_payment_id UUID;
  v_idem TEXT := COALESCE(NULLIF(trim(p_idempotency_key), ''), gen_random_uuid()::text);
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: user session required.';
  END IF;

  IF NOT public.auth_user_has_permission(p_tenant_id, 'sales.create') THEN
    RAISE EXCEPTION 'Forbidden: missing sales.create permission for this workspace.';
  END IF;

  IF NOT public.auth_user_can_access_branch(p_tenant_id, p_branch_id) THEN
    RAISE EXCEPTION 'Forbidden: user is not authorized for the selected branch.';
  END IF;

  -- Idempotency check
  SELECT id, invoice_number, total_amount, amount_paid, balance_due, status
  INTO v_existing_sale
  FROM public.sales
  WHERE tenant_id = p_tenant_id AND idempotency_key = v_idem
  LIMIT 1;

  IF v_existing_sale.id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'sale_id', v_existing_sale.id,
      'invoice_number', v_existing_sale.invoice_number,
      'total_amount', v_existing_sale.total_amount,
      'amount_paid', v_existing_sale.amount_paid,
      'balance_due', v_existing_sale.balance_due,
      'status', v_existing_sale.status,
      'idempotent_replay', TRUE
    );
  END IF;

  SELECT * INTO v_tenant FROM public.tenants WHERE id = p_tenant_id FOR SHARE;
  IF v_tenant.id IS NULL THEN
    RAISE EXCEPTION 'Tenant not found.';
  END IF;
  IF v_tenant.status = 'suspended' THEN
    RAISE EXCEPTION 'Workspace subscription is suspended. Please contact J-Som Tech billing.';
  END IF;

  -- Lock tenant_settings row to allocate gap-free sequential invoice number
  SELECT * INTO v_settings
  FROM public.tenant_settings
  WHERE tenant_id = p_tenant_id
  FOR UPDATE;

  v_seq := v_settings.next_invoice_number;
  v_invoice_num := v_settings.invoice_prefix || '-' || lpad(v_seq::text, 6, '0');

  UPDATE public.tenant_settings
  SET next_invoice_number = v_seq + 1
  WHERE id = v_settings.id;

  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Sale must contain at least one line item.';
  END IF;

  -- Pre-calc subtotal
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := round((v_item->>'quantity')::numeric, 3);
    v_unit_price := round((v_item->>'unit_price')::numeric, 2);
    v_line_discount := round(COALESCE((v_item->>'line_discount')::numeric, 0), 2);
    IF v_qty <= 0 OR v_unit_price < 0 THEN
      RAISE EXCEPTION 'Invalid item quantity or price.';
    END IF;
    v_subtotal := v_subtotal + round((v_qty * v_unit_price) - v_line_discount, 2);
  END LOOP;

  IF p_discount_amount > v_subtotal THEN
    RAISE EXCEPTION 'Discount cannot exceed sale subtotal.';
  END IF;

  IF p_discount_amount > 0 AND NOT public.auth_user_has_permission(p_tenant_id, 'sales.discount') THEN
    RAISE EXCEPTION 'Forbidden: missing sales.discount permission.';
  END IF;

  v_total := round(v_subtotal - COALESCE(p_discount_amount, 0) + COALESCE(p_tax_amount, 0), 2);
  IF v_subtotal > 0 THEN
    v_discount_pct := round((COALESCE(p_discount_amount, 0) / v_subtotal) * 100, 2);
  END IF;

  -- Sum payments
  IF p_payments IS NOT NULL AND jsonb_typeof(p_payments) = 'array' THEN
    FOR v_pay IN SELECT * FROM jsonb_array_elements(p_payments)
    LOOP
      IF round((v_pay->>'amount')::numeric, 2) > 0 THEN
        v_paid := v_paid + round((v_pay->>'amount')::numeric, 2);
      END IF;
    END LOOP;
  END IF;

  IF v_paid > v_total THEN
    v_paid := v_total;
  END IF;

  v_balance_due := round(v_total - v_paid, 2);

  IF v_balance_due > 0 AND p_customer_id IS NULL THEN
    RAISE EXCEPTION 'Customer selection is required for credit or partial-payment sales.';
  END IF;

  IF v_balance_due = 0 THEN
    v_sale_status := 'completed';
  ELSIF v_paid > 0 THEN
    v_sale_status := 'partially_paid';
  ELSE
    v_sale_status := 'credit';
  END IF;

  INSERT INTO public.sales (
    tenant_id, branch_id, customer_id, cashier_id, invoice_number, status,
    currency_code, subtotal, discount_amount, discount_percent, tax_amount,
    total_amount, amount_paid, balance_due, due_date, notes, idempotency_key
  )
  VALUES (
    p_tenant_id, p_branch_id, p_customer_id, v_user_id, v_invoice_num, v_sale_status,
    v_tenant.default_currency, v_subtotal, COALESCE(p_discount_amount, 0), v_discount_pct,
    COALESCE(p_tax_amount, 0), v_total, v_paid, v_balance_due, p_due_date, p_notes, v_idem
  )
  RETURNING id INTO v_sale_id;

  -- Process each item: verify tenant ownership, deduct inventory once, write stock movement
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item->>'product_id')::uuid AND tenant_id = p_tenant_id
    FOR SHARE;

    IF v_product.id IS NULL THEN
      RAISE EXCEPTION 'Product does not belong to this workspace.';
    END IF;

    v_qty := round((v_item->>'quantity')::numeric, 3);
    v_unit_price := round((v_item->>'unit_price')::numeric, 2);
    v_line_discount := round(COALESCE((v_item->>'line_discount')::numeric, 0), 2);
    v_line_total := round((v_qty * v_unit_price) - v_line_discount, 2);

    SELECT * INTO v_inv
    FROM public.inventory_balances
    WHERE tenant_id = p_tenant_id AND branch_id = p_branch_id AND product_id = v_product.id
    FOR UPDATE;

    v_qty_before := COALESCE(v_inv.quantity_on_hand, 0);
    v_unit_cost := COALESCE(NULLIF(v_inv.average_unit_cost, 0), v_product.purchase_price, 0);

    IF v_product.track_inventory THEN
      IF NOT v_settings.allow_negative_stock AND v_qty_before < v_qty THEN
        RAISE EXCEPTION 'Insufficient stock for "%" (available: %, requested: %).', v_product.name, v_qty_before, v_qty;
      END IF;

      v_qty_after := v_qty_before - v_qty;

      IF v_inv.id IS NULL THEN
        INSERT INTO public.inventory_balances (
          tenant_id, branch_id, product_id, quantity_on_hand, average_unit_cost, currency_code, last_movement_at
        )
        VALUES (p_tenant_id, p_branch_id, v_product.id, v_qty_after, v_unit_cost, v_tenant.default_currency, NOW());
      ELSE
        UPDATE public.inventory_balances
        SET quantity_on_hand = v_qty_after, last_movement_at = NOW()
        WHERE id = v_inv.id;
      END IF;

      INSERT INTO public.stock_movements (
        tenant_id, branch_id, product_id, movement_type, quantity_delta,
        quantity_before, quantity_after, unit_cost, currency_code,
        reference_type, reference_id, reason, created_by
      )
      VALUES (
        p_tenant_id, p_branch_id, v_product.id, 'sale_deduction', -v_qty,
        v_qty_before, v_qty_after, v_unit_cost, v_tenant.default_currency,
        'sale', v_sale_id, 'POS Sale ' || v_invoice_num, v_user_id
      );

      -- Low stock notification trigger
      IF v_settings.low_stock_notifications AND v_qty_after <= v_product.minimum_stock_level THEN
        INSERT INTO public.notifications (
          tenant_id, branch_id, category, severity,
          title_en, title_so, message_en, message_so, action_url
        )
        VALUES (
          p_tenant_id, p_branch_id, 'low_stock', 'warning',
          'Low Stock Alert: ' || v_product.name,
          'Digniin Alaab Yaraan: ' || v_product.name,
          v_product.name || ' has ' || v_qty_after || ' units remaining (minimum: ' || v_product.minimum_stock_level || ').',
          v_product.name || ' waxaa ku haray ' || v_qty_after || ' (xaddiga ugu yar: ' || v_product.minimum_stock_level || ').',
          '/app/inventory'
        );
      END IF;
    END IF;

    v_cogs := v_cogs + round(v_qty * v_unit_cost, 2);

    INSERT INTO public.sale_items (
      tenant_id, sale_id, product_id, product_name_snapshot, sku_snapshot,
      quantity, unit_cost, unit_price, line_discount, line_total, currency_code
    )
    VALUES (
      p_tenant_id, v_sale_id, v_product.id, v_product.name, v_product.sku,
      v_qty, v_unit_cost, v_unit_price, v_line_discount, v_line_total, v_tenant.default_currency
    );
  END LOOP;

  UPDATE public.sales SET cost_of_goods_sold = v_cogs WHERE id = v_sale_id;

  -- Create Invoice record
  INSERT INTO public.invoices (
    tenant_id, branch_id, sale_id, customer_id, invoice_number,
    currency_code, total_amount, paid_amount, balance_due, due_date
  )
  VALUES (
    p_tenant_id, p_branch_id, v_sale_id, p_customer_id, v_invoice_num,
    v_tenant.default_currency, v_total, v_paid, v_balance_due, p_due_date
  );

  -- Record payments
  IF p_payments IS NOT NULL AND jsonb_typeof(p_payments) = 'array' THEN
    FOR v_pay IN SELECT * FROM jsonb_array_elements(p_payments)
    LOOP
      IF round((v_pay->>'amount')::numeric, 2) > 0 THEN
        INSERT INTO public.payments (
          tenant_id, branch_id, direction, payment_method, transaction_reference,
          payer_phone, status, currency_code, amount, sale_id, customer_id, recorded_by
        )
        VALUES (
          p_tenant_id, p_branch_id, 'inbound',
          (v_pay->>'payment_method')::payment_method_type,
          NULLIF(trim(COALESCE(v_pay->>'transaction_reference', '')), ''),
          NULLIF(trim(COALESCE(v_pay->>'payer_phone', '')), ''),
          CASE WHEN (v_pay->>'payment_method') = 'cash' THEN 'reconciled'::payment_status ELSE 'recorded'::payment_status END,
          v_tenant.default_currency,
          round((v_pay->>'amount')::numeric, 2),
          v_sale_id,
          p_customer_id,
          v_user_id
        )
        RETURNING id INTO v_payment_id;
      END IF;
    END LOOP;
  END IF;

  -- Update Customer totals & credit receivable ledger
  IF p_customer_id IS NOT NULL THEN
    UPDATE public.customers
    SET total_purchases = total_purchases + v_total,
        total_paid = total_paid + v_paid,
        outstanding_balance = outstanding_balance + v_balance_due,
        oldest_due_date = CASE
          WHEN v_balance_due > 0 AND oldest_due_date IS NULL THEN COALESCE(p_due_date, CURRENT_DATE + 14)
          ELSE oldest_due_date
        END
    WHERE id = p_customer_id AND tenant_id = p_tenant_id
    RETURNING outstanding_balance INTO v_cust_balance;

    IF v_balance_due > 0 THEN
      INSERT INTO public.customer_ledger_entries (
        tenant_id, branch_id, customer_id, entry_type, debit_amount, credit_amount,
        balance_after, currency_code, sale_id, due_date, notes, created_by
      )
      VALUES (
        p_tenant_id, p_branch_id, p_customer_id, 'credit_sale', v_balance_due, 0.00,
        v_cust_balance, v_tenant.default_currency, v_sale_id, p_due_date,
        'Credit balance from Invoice ' || v_invoice_num, v_user_id
      );
    END IF;
  END IF;

  -- Large discount notification
  IF v_discount_pct >= v_settings.large_discount_alert_percent AND v_discount_pct > 0 THEN
    INSERT INTO public.notifications (
      tenant_id, branch_id, category, severity,
      title_en, title_so, message_en, message_so, action_url
    )
    VALUES (
      p_tenant_id, p_branch_id, 'large_discount', 'warning',
      'Large Discount Applied (' || v_discount_pct || '%)',
      'Qiimo Dhimis Weyn (' || v_discount_pct || '%)',
      'Invoice ' || v_invoice_num || ' included a ' || v_discount_pct || '% discount.',
      'Qaansheegta ' || v_invoice_num || ' waxaa lagu sameeyay qiimo dhimis ' || v_discount_pct || '%.',
      '/app/sales/' || v_sale_id
    );
  END IF;

  INSERT INTO public.audit_logs (
    tenant_id, branch_id, actor_user_id, action, entity_type, entity_id, metadata
  )
  VALUES (
    p_tenant_id, p_branch_id, v_user_id, 'sale.completed', 'sales', v_sale_id::text,
    jsonb_build_object(
      'invoice_number', v_invoice_num,
      'total_amount', v_total,
      'amount_paid', v_paid,
      'balance_due', v_balance_due
    )
  );

  RETURN jsonb_build_object(
    'sale_id', v_sale_id,
    'invoice_number', v_invoice_num,
    'total_amount', v_total,
    'amount_paid', v_paid,
    'balance_due', v_balance_due,
    'status', v_sale_status,
    'idempotent_replay', FALSE
  );
END;
$$;

-- 4. Atomic Idempotent Purchase Order Goods Receipt
CREATE OR REPLACE FUNCTION public.receive_purchase_order(
  p_tenant_id UUID,
  p_purchase_order_id UUID,
  p_items JSONB,
  p_supplier_delivery_ref TEXT DEFAULT NULL,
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
  v_existing RECORD;
  v_po RECORD;
  v_receipt_id UUID;
  v_receipt_num TEXT;
  v_item JSONB;
  v_po_item RECORD;
  v_recv_qty NUMERIC(14,3);
  v_inv RECORD;
  v_qty_before NUMERIC(14,3);
  v_qty_after NUMERIC(14,3);
  v_new_avg_cost NUMERIC(14,2);
  v_receipt_value NUMERIC(14,2) := 0.00;
  v_all_received BOOLEAN := TRUE;
  v_sup_balance NUMERIC(14,2);
  v_idem TEXT := COALESCE(NULLIF(trim(p_idempotency_key), ''), gen_random_uuid()::text);
BEGIN
  IF v_user_id IS NULL OR NOT public.auth_user_has_permission(p_tenant_id, 'purchases.manage') THEN
    RAISE EXCEPTION 'Forbidden: missing purchases.manage permission.';
  END IF;

  -- Idempotency check prevents duplicate stock additions on retries
  SELECT id, receipt_number INTO v_existing
  FROM public.goods_receipts
  WHERE tenant_id = p_tenant_id AND idempotency_key = v_idem
  LIMIT 1;

  IF v_existing.id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'goods_receipt_id', v_existing.id,
      'receipt_number', v_existing.receipt_number,
      'idempotent_replay', TRUE
    );
  END IF;

  SELECT * INTO v_po
  FROM public.purchase_orders
  WHERE id = p_purchase_order_id AND tenant_id = p_tenant_id
  FOR UPDATE;

  IF v_po.id IS NULL THEN
    RAISE EXCEPTION 'Purchase order not found.';
  END IF;
  IF v_po.status IN ('received', 'cancelled') THEN
    RAISE EXCEPTION 'Purchase order is already %.', v_po.status;
  END IF;

  v_receipt_num := 'GRN-' || v_po.po_number || '-' || floor(extract(epoch FROM NOW()))::text;

  INSERT INTO public.goods_receipts (
    tenant_id, branch_id, purchase_order_id, supplier_id, receipt_number,
    supplier_delivery_ref, notes, idempotency_key, received_by
  )
  VALUES (
    p_tenant_id, v_po.branch_id, v_po.id, v_po.supplier_id, v_receipt_num,
    p_supplier_delivery_ref, p_notes, v_idem, v_user_id
  )
  RETURNING id INTO v_receipt_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    SELECT * INTO v_po_item
    FROM public.purchase_order_items
    WHERE id = (v_item->>'purchase_order_item_id')::uuid AND purchase_order_id = v_po.id
    FOR UPDATE;

    v_recv_qty := round((v_item->>'received_quantity')::numeric, 3);
    IF v_recv_qty > 0 THEN
      IF (v_po_item.received_quantity + v_recv_qty) > v_po_item.ordered_quantity THEN
        RAISE EXCEPTION 'Received quantity cannot exceed ordered quantity.';
      END IF;

      UPDATE public.purchase_order_items
      SET received_quantity = received_quantity + v_recv_qty
      WHERE id = v_po_item.id;

      INSERT INTO public.goods_receipt_items (
        tenant_id, goods_receipt_id, purchase_order_item_id, product_id, received_quantity, unit_cost
      )
      VALUES (p_tenant_id, v_receipt_id, v_po_item.id, v_po_item.product_id, v_recv_qty, v_po_item.unit_cost);

      SELECT * INTO v_inv
      FROM public.inventory_balances
      WHERE tenant_id = p_tenant_id AND branch_id = v_po.branch_id AND product_id = v_po_item.product_id
      FOR UPDATE;

      v_qty_before := COALESCE(v_inv.quantity_on_hand, 0);
      v_qty_after := v_qty_before + v_recv_qty;

      IF v_qty_after > 0 AND v_qty_before > 0 THEN
        v_new_avg_cost := round(((v_qty_before * v_inv.average_unit_cost) + (v_recv_qty * v_po_item.unit_cost)) / v_qty_after, 2);
      ELSE
        v_new_avg_cost := v_po_item.unit_cost;
      END IF;

      IF v_inv.id IS NULL THEN
        INSERT INTO public.inventory_balances (
          tenant_id, branch_id, product_id, quantity_on_hand, average_unit_cost, currency_code, last_movement_at
        )
        VALUES (p_tenant_id, v_po.branch_id, v_po_item.product_id, v_qty_after, v_new_avg_cost, v_po.currency_code, NOW());
      ELSE
        UPDATE public.inventory_balances
        SET quantity_on_hand = v_qty_after,
            average_unit_cost = v_new_avg_cost,
            last_movement_at = NOW()
        WHERE id = v_inv.id;
      END IF;

      UPDATE public.products
      SET purchase_price = v_po_item.unit_cost
      WHERE id = v_po_item.product_id AND tenant_id = p_tenant_id;

      INSERT INTO public.stock_movements (
        tenant_id, branch_id, product_id, movement_type, quantity_delta,
        quantity_before, quantity_after, unit_cost, currency_code,
        reference_type, reference_id, reason, created_by
      )
      VALUES (
        p_tenant_id, v_po.branch_id, v_po_item.product_id, 'purchase_receipt', v_recv_qty,
        v_qty_before, v_qty_after, v_po_item.unit_cost, v_po.currency_code,
        'goods_receipt', v_receipt_id, 'Goods receipt ' || v_receipt_num || ' for ' || v_po.po_number, v_user_id
      );

      v_receipt_value := v_receipt_value + round(v_recv_qty * v_po_item.unit_cost, 2);
    END IF;
  END LOOP;

  SELECT bool_and(received_quantity >= ordered_quantity)
  INTO v_all_received
  FROM public.purchase_order_items
  WHERE purchase_order_id = v_po.id;

  UPDATE public.purchase_orders
  SET status = CASE WHEN v_all_received THEN 'received'::purchase_order_status ELSE 'partially_received'::purchase_order_status END,
      balance_due = total_amount - amount_paid
  WHERE id = v_po.id;

  IF v_receipt_value > 0 THEN
    UPDATE public.suppliers
    SET total_purchased = total_purchased + v_receipt_value,
        outstanding_balance = outstanding_balance + v_receipt_value
    WHERE id = v_po.supplier_id AND tenant_id = p_tenant_id
    RETURNING outstanding_balance INTO v_sup_balance;

    INSERT INTO public.supplier_ledger_entries (
      tenant_id, branch_id, supplier_id, entry_type, debit_amount, credit_amount,
      balance_after, currency_code, purchase_order_id, notes, created_by
    )
    VALUES (
      p_tenant_id, v_po.branch_id, v_po.supplier_id, 'purchase_invoice', v_receipt_value, 0.00,
      v_sup_balance, v_po.currency_code, v_po.id, 'Goods received under ' || v_receipt_num, v_user_id
    );
  END IF;

  INSERT INTO public.audit_logs (
    tenant_id, branch_id, actor_user_id, action, entity_type, entity_id, metadata
  )
  VALUES (
    p_tenant_id, v_po.branch_id, v_user_id, 'purchase.received', 'goods_receipts', v_receipt_id::text,
    jsonb_build_object('po_number', v_po.po_number, 'receipt_value', v_receipt_value)
  );

  RETURN jsonb_build_object(
    'goods_receipt_id', v_receipt_id,
    'receipt_number', v_receipt_num,
    'receipt_value', v_receipt_value,
    'idempotent_replay', FALSE
  );
END;
$$;

-- 5. Atomic Stock Adjustment & Inter-Branch Stock Transfer
CREATE OR REPLACE FUNCTION public.adjust_or_transfer_stock(
  p_tenant_id UUID,
  p_branch_id UUID,
  p_product_id UUID,
  p_movement_type stock_movement_type,
  p_quantity NUMERIC(14,3),
  p_reason TEXT,
  p_destination_branch_id UUID DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_product RECORD;
  v_settings RECORD;
  v_src_inv RECORD;
  v_dst_inv RECORD;
  v_src_before NUMERIC(14,3);
  v_src_after NUMERIC(14,3);
  v_dst_before NUMERIC(14,3);
  v_dst_after NUMERIC(14,3);
  v_delta NUMERIC(14,3);
  v_cost NUMERIC(14,2);
  v_idem TEXT := COALESCE(NULLIF(trim(p_idempotency_key), ''), gen_random_uuid()::text);
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF p_movement_type = 'transfer_out' THEN
    IF NOT public.auth_user_has_permission(p_tenant_id, 'inventory.transfer') THEN
      RAISE EXCEPTION 'Forbidden: missing inventory.transfer permission.';
    END IF;
    IF p_destination_branch_id IS NULL OR p_destination_branch_id = p_branch_id THEN
      RAISE EXCEPTION 'Valid destination branch required for stock transfer.';
    END IF;
  ELSE
    IF NOT public.auth_user_has_permission(p_tenant_id, 'inventory.adjust') THEN
      RAISE EXCEPTION 'Forbidden: missing inventory.adjust permission.';
    END IF;
  END IF;

  IF NOT public.auth_user_can_access_branch(p_tenant_id, p_branch_id) THEN
    RAISE EXCEPTION 'Forbidden: no access to source branch.';
  END IF;

  IF p_quantity <= 0 THEN
    RAISE EXCEPTION 'Quantity must be positive.';
  END IF;
  IF trim(COALESCE(p_reason, '')) = '' THEN
    RAISE EXCEPTION 'A clear reason is mandatory for every stock movement.';
  END IF;

  SELECT * INTO v_product FROM public.products WHERE id = p_product_id AND tenant_id = p_tenant_id;
  IF v_product.id IS NULL THEN
    RAISE EXCEPTION 'Product not found.';
  END IF;

  SELECT * INTO v_settings FROM public.tenant_settings WHERE tenant_id = p_tenant_id;

  SELECT * INTO v_src_inv
  FROM public.inventory_balances
  WHERE tenant_id = p_tenant_id AND branch_id = p_branch_id AND product_id = p_product_id
  FOR UPDATE;

  v_src_before := COALESCE(v_src_inv.quantity_on_hand, 0);
  v_cost := COALESCE(NULLIF(v_src_inv.average_unit_cost, 0), v_product.purchase_price, 0);

  IF p_movement_type IN ('initial_stock', 'adjustment_in') THEN
    v_delta := p_quantity;
  ELSIF p_movement_type IN ('adjustment_out', 'transfer_out') THEN
    IF NOT v_settings.allow_negative_stock AND v_src_before < p_quantity THEN
      RAISE EXCEPTION 'Insufficient stock in source branch (available: %).', v_src_before;
    END IF;
    v_delta := -p_quantity;
  ELSE
    RAISE EXCEPTION 'Unsupported manual movement type: %', p_movement_type;
  END IF;

  v_src_after := v_src_before + v_delta;

  IF v_src_inv.id IS NULL THEN
    INSERT INTO public.inventory_balances (
      tenant_id, branch_id, product_id, quantity_on_hand, average_unit_cost, currency_code, last_movement_at
    )
    VALUES (p_tenant_id, p_branch_id, p_product_id, v_src_after, v_cost, v_product.currency_code, NOW());
  ELSE
    UPDATE public.inventory_balances
    SET quantity_on_hand = v_src_after, last_movement_at = NOW()
    WHERE id = v_src_inv.id;
  END IF;

  INSERT INTO public.stock_movements (
    tenant_id, branch_id, product_id, movement_type, quantity_delta,
    quantity_before, quantity_after, unit_cost, currency_code,
    counterparty_branch_id, reason, idempotency_key, created_by
  )
  VALUES (
    p_tenant_id, p_branch_id, p_product_id, p_movement_type, v_delta,
    v_src_before, v_src_after, v_cost, v_product.currency_code,
    p_destination_branch_id, trim(p_reason), v_idem, v_user_id
  );

  -- Handle destination branch for transfer
  IF p_movement_type = 'transfer_out' THEN
    SELECT * INTO v_dst_inv
    FROM public.inventory_balances
    WHERE tenant_id = p_tenant_id AND branch_id = p_destination_branch_id AND product_id = p_product_id
    FOR UPDATE;

    v_dst_before := COALESCE(v_dst_inv.quantity_on_hand, 0);
    v_dst_after := v_dst_before + p_quantity;

    IF v_dst_inv.id IS NULL THEN
      INSERT INTO public.inventory_balances (
        tenant_id, branch_id, product_id, quantity_on_hand, average_unit_cost, currency_code, last_movement_at
      )
      VALUES (p_tenant_id, p_destination_branch_id, p_product_id, v_dst_after, v_cost, v_product.currency_code, NOW());
    ELSE
      UPDATE public.inventory_balances
      SET quantity_on_hand = v_dst_after, last_movement_at = NOW()
      WHERE id = v_dst_inv.id;
    END IF;

    INSERT INTO public.stock_movements (
      tenant_id, branch_id, product_id, movement_type, quantity_delta,
      quantity_before, quantity_after, unit_cost, currency_code,
      counterparty_branch_id, reason, idempotency_key, created_by
    )
    VALUES (
      p_tenant_id, p_destination_branch_id, p_product_id, 'transfer_in', p_quantity,
      v_dst_before, v_dst_after, v_cost, v_product.currency_code,
      p_branch_id, trim(p_reason), v_idem || '-dst', v_user_id
    );
  END IF;

  INSERT INTO public.audit_logs (
    tenant_id, branch_id, actor_user_id, action, entity_type, entity_id, metadata
  )
  VALUES (
    p_tenant_id, p_branch_id, v_user_id, 'inventory.' || p_movement_type::text, 'products', p_product_id::text,
    jsonb_build_object('quantity', p_quantity, 'reason', p_reason, 'destination_branch_id', p_destination_branch_id)
  );

  RETURN jsonb_build_object(
    'product_id', p_product_id,
    'quantity_before', v_src_before,
    'quantity_after', v_src_after
  );
END;
$$;

-- 6. Atomic Customer Debt Collection & Supplier Payment RPCs
CREATE OR REPLACE FUNCTION public.record_customer_payment(
  p_tenant_id UUID,
  p_branch_id UUID,
  p_customer_id UUID,
  p_amount NUMERIC(14,2),
  p_payment_method payment_method_type,
  p_transaction_reference TEXT DEFAULT NULL,
  p_sale_id UUID DEFAULT NULL,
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
  v_cust RECORD;
  v_payment_id UUID;
  v_new_balance NUMERIC(14,2);
  v_idem TEXT := COALESCE(NULLIF(trim(p_idempotency_key), ''), gen_random_uuid()::text);
BEGIN
  IF v_user_id IS NULL OR NOT public.auth_user_has_permission(p_tenant_id, 'customers.manage') THEN
    RAISE EXCEPTION 'Forbidden: missing customers.manage permission.';
  END IF;

  IF p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero.';
  END IF;

  SELECT * INTO v_cust
  FROM public.customers
  WHERE id = p_customer_id AND tenant_id = p_tenant_id
  FOR UPDATE;

  IF v_cust.id IS NULL THEN
    RAISE EXCEPTION 'Customer not found.';
  END IF;

  INSERT INTO public.payments (
    tenant_id, branch_id, direction, payment_method, transaction_reference,
    status, currency_code, amount, sale_id, customer_id, notes, idempotency_key, recorded_by
  )
  VALUES (
    p_tenant_id, p_branch_id, 'inbound', p_payment_method,
    NULLIF(trim(COALESCE(p_transaction_reference, '')), ''),
    CASE WHEN p_payment_method = 'cash' THEN 'reconciled'::payment_status ELSE 'recorded'::payment_status END,
    v_cust.currency_code, p_amount, p_sale_id, p_customer_id, p_notes, v_idem, v_user_id
  )
  RETURNING id INTO v_payment_id;

  v_new_balance := GREATEST(0, v_cust.outstanding_balance - p_amount);

  UPDATE public.customers
  SET total_paid = total_paid + p_amount,
      outstanding_balance = v_new_balance,
      oldest_due_date = CASE WHEN v_new_balance = 0 THEN NULL ELSE oldest_due_date END
  WHERE id = p_customer_id;

  IF p_sale_id IS NOT NULL THEN
    UPDATE public.sales
    SET amount_paid = LEAST(total_amount, amount_paid + p_amount),
        balance_due = GREATEST(0, balance_due - p_amount),
        status = CASE WHEN GREATEST(0, balance_due - p_amount) = 0 THEN 'completed'::sale_status ELSE 'partially_paid'::sale_status END
    WHERE id = p_sale_id AND tenant_id = p_tenant_id;

    UPDATE public.invoices
    SET paid_amount = LEAST(total_amount, paid_amount + p_amount),
        balance_due = GREATEST(0, balance_due - p_amount)
    WHERE sale_id = p_sale_id AND tenant_id = p_tenant_id;
  END IF;

  INSERT INTO public.customer_ledger_entries (
    tenant_id, branch_id, customer_id, entry_type, debit_amount, credit_amount,
    balance_after, currency_code, sale_id, payment_id, notes, created_by
  )
  VALUES (
    p_tenant_id, p_branch_id, p_customer_id, 'payment_received', 0.00, p_amount,
    v_new_balance, v_cust.currency_code, p_sale_id, v_payment_id,
    COALESCE(p_notes, 'Customer debt collection'), v_user_id
  );

  INSERT INTO public.audit_logs (
    tenant_id, branch_id, actor_user_id, action, entity_type, entity_id, metadata
  )
  VALUES (
    p_tenant_id, p_branch_id, v_user_id, 'customer.payment_collected', 'payments', v_payment_id::text,
    jsonb_build_object('customer_id', p_customer_id, 'amount', p_amount, 'new_balance', v_new_balance)
  );

  RETURN jsonb_build_object('payment_id', v_payment_id, 'new_balance', v_new_balance);
END;
$$;

-- 7. Atomic Sale Return & Refund Workflow (Preserves Original Sale)
CREATE OR REPLACE FUNCTION public.process_sale_return(
  p_tenant_id UUID,
  p_sale_id UUID,
  p_items JSONB,
  p_reason TEXT,
  p_restock_items BOOLEAN DEFAULT TRUE,
  p_refund_method payment_method_type DEFAULT 'cash',
  p_refund_reference TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_sale RECORD;
  v_return_id UUID;
  v_return_num TEXT;
  v_item JSONB;
  v_sale_item RECORD;
  v_ret_qty NUMERIC(14,3);
  v_line_refund NUMERIC(14,2);
  v_total_return NUMERIC(14,2) := 0.00;
  v_inv RECORD;
  v_qty_before NUMERIC(14,3);
  v_qty_after NUMERIC(14,3);
  v_cash_refund NUMERIC(14,2) := 0.00;
  v_credit_reduction NUMERIC(14,2) := 0.00;
  v_all_returned BOOLEAN;
  v_cust_balance NUMERIC(14,2);
BEGIN
  IF v_user_id IS NULL OR NOT public.auth_user_has_permission(p_tenant_id, 'sales.refund') THEN
    RAISE EXCEPTION 'Forbidden: missing sales.refund permission.';
  END IF;

  IF trim(COALESCE(p_reason, '')) = '' THEN
    RAISE EXCEPTION 'Return reason is required.';
  END IF;

  SELECT * INTO v_sale FROM public.sales WHERE id = p_sale_id AND tenant_id = p_tenant_id FOR UPDATE;
  IF v_sale.id IS NULL THEN
    RAISE EXCEPTION 'Original sale not found.';
  END IF;

  v_return_num := 'RET-' || v_sale.invoice_number || '-' || floor(extract(epoch FROM NOW()))::text;

  INSERT INTO public.returns (
    tenant_id, branch_id, sale_id, customer_id, return_number, reason,
    restock_items, currency_code, total_return_amount, processed_by
  )
  VALUES (
    p_tenant_id, v_sale.branch_id, v_sale.id, v_sale.customer_id, v_return_num,
    trim(p_reason), p_restock_items, v_sale.currency_code, 0.00, v_user_id
  )
  RETURNING id INTO v_return_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    SELECT * INTO v_sale_item
    FROM public.sale_items
    WHERE id = (v_item->>'sale_item_id')::uuid AND sale_id = v_sale.id
    FOR UPDATE;

    v_ret_qty := round((v_item->>'quantity')::numeric, 3);
    IF v_ret_qty <= 0 OR (v_sale_item.returned_quantity + v_ret_qty) > v_sale_item.quantity THEN
      RAISE EXCEPTION 'Invalid return quantity for %.', v_sale_item.product_name_snapshot;
    END IF;

    v_line_refund := round((v_sale_item.line_total / v_sale_item.quantity) * v_ret_qty, 2);
    v_total_return := v_total_return + v_line_refund;

    UPDATE public.sale_items
    SET returned_quantity = returned_quantity + v_ret_qty
    WHERE id = v_sale_item.id;

    INSERT INTO public.return_items (
      tenant_id, return_id, sale_item_id, product_id, quantity, refund_amount, restocked
    )
    VALUES (
      p_tenant_id, v_return_id, v_sale_item.id, v_sale_item.product_id, v_ret_qty, v_line_refund, p_restock_items
    );

    IF p_restock_items THEN
      SELECT * INTO v_inv
      FROM public.inventory_balances
      WHERE tenant_id = p_tenant_id AND branch_id = v_sale.branch_id AND product_id = v_sale_item.product_id
      FOR UPDATE;

      v_qty_before := COALESCE(v_inv.quantity_on_hand, 0);
      v_qty_after := v_qty_before + v_ret_qty;

      UPDATE public.inventory_balances
      SET quantity_on_hand = v_qty_after, last_movement_at = NOW()
      WHERE id = v_inv.id;

      INSERT INTO public.stock_movements (
        tenant_id, branch_id, product_id, movement_type, quantity_delta,
        quantity_before, quantity_after, unit_cost, currency_code,
        reference_type, reference_id, reason, created_by
      )
      VALUES (
        p_tenant_id, v_sale.branch_id, v_sale_item.product_id, 'sale_return', v_ret_qty,
        v_qty_before, v_qty_after, v_sale_item.unit_cost, v_sale.currency_code,
        'return', v_return_id, 'Customer return ' || v_return_num || ': ' || trim(p_reason), v_user_id
      );
    END IF;
  END LOOP;

  UPDATE public.returns SET total_return_amount = v_total_return WHERE id = v_return_id;

  -- First reduce any unpaid balance_due on the sale, then issue refund for paid excess
  v_credit_reduction := LEAST(v_sale.balance_due, v_total_return);
  v_cash_refund := GREATEST(0, v_total_return - v_credit_reduction);

  SELECT bool_and(returned_quantity >= quantity) INTO v_all_returned
  FROM public.sale_items WHERE sale_id = v_sale.id;

  UPDATE public.sales
  SET refunded_amount = refunded_amount + v_total_return,
      balance_due = GREATEST(0, balance_due - v_credit_reduction),
      status = CASE WHEN v_all_returned THEN 'returned'::sale_status ELSE 'partially_returned'::sale_status END
  WHERE id = v_sale.id;

  IF v_credit_reduction > 0 AND v_sale.customer_id IS NOT NULL THEN
    UPDATE public.customers
    SET outstanding_balance = GREATEST(0, outstanding_balance - v_credit_reduction)
    WHERE id = v_sale.customer_id
    RETURNING outstanding_balance INTO v_cust_balance;

    INSERT INTO public.customer_ledger_entries (
      tenant_id, branch_id, customer_id, entry_type, debit_amount, credit_amount,
      balance_after, currency_code, sale_id, notes, created_by
    )
    VALUES (
      p_tenant_id, v_sale.branch_id, v_sale.customer_id, 'refund_issued', 0.00, v_credit_reduction,
      v_cust_balance, v_sale.currency_code, v_sale.id, 'Credit reduced by return ' || v_return_num, v_user_id
    );
  END IF;

  IF v_cash_refund > 0 THEN
    INSERT INTO public.refunds (
      tenant_id, branch_id, sale_id, return_id, payment_method, transaction_reference,
      currency_code, amount, reason, processed_by
    )
    VALUES (
      p_tenant_id, v_sale.branch_id, v_sale.id, v_return_id, p_refund_method,
      p_refund_reference, v_sale.currency_code, v_cash_refund, trim(p_reason), v_user_id
    );

    INSERT INTO public.payments (
      tenant_id, branch_id, direction, payment_method, transaction_reference,
      status, currency_code, amount, sale_id, customer_id, notes, recorded_by
    )
    VALUES (
      p_tenant_id, v_sale.branch_id, 'outbound', p_refund_method, p_refund_reference,
      'refunded', v_sale.currency_code, v_cash_refund, v_sale.id, v_sale.customer_id,
      'Refund for return ' || v_return_num, v_user_id
    );
  END IF;

  INSERT INTO public.notifications (
    tenant_id, branch_id, category, severity,
    title_en, title_so, message_en, message_so, action_url
  )
  VALUES (
    p_tenant_id, v_sale.branch_id, 'refund', 'info',
    'Sale Return Processed: ' || v_return_num,
    'Alaab La Soo Celiyay: ' || v_return_num,
    'Return of ' || v_total_return || ' ' || v_sale.currency_code || ' processed on Invoice ' || v_sale.invoice_number,
    'Soo celin dhan ' || v_total_return || ' ' || v_sale.currency_code || ' ayaa lagu sameeyay ' || v_sale.invoice_number,
    '/app/sales/' || v_sale.id
  );

  INSERT INTO public.audit_logs (
    tenant_id, branch_id, actor_user_id, action, entity_type, entity_id, metadata
  )
  VALUES (
    p_tenant_id, v_sale.branch_id, v_user_id, 'sale.returned', 'returns', v_return_id::text,
    jsonb_build_object('sale_id', v_sale.id, 'total_return', v_total_return, 'cash_refund', v_cash_refund)
  );

  RETURN jsonb_build_object(
    'return_id', v_return_id,
    'return_number', v_return_num,
    'total_return_amount', v_total_return,
    'cash_refund', v_cash_refund
  );
END;
$$;
