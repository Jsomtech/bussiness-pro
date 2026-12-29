-- =============================================================================
-- GANACSI PRO (J-SOM TECH) — MIGRATION 0008: ROW LEVEL SECURITY & PRIVATE STORAGE
-- =============================================================================
-- Principle: Business A can NEVER read, insert, update, delete, or infer Business B records.

-- Enable RLS across EVERY table in public
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_counts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_count_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.return_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goods_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goods_receipt_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_reconciliations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feature_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_ticket_messages ENABLE ROW LEVEL SECURITY;

-- 1. Profiles Policies
CREATE POLICY profiles_select_own_or_coworker ON public.profiles
  FOR SELECT USING (
    id = auth.uid()
    OR public.is_platform_admin()
    OR EXISTS (
      SELECT 1 FROM public.tenant_memberships tm1
      JOIN public.tenant_memberships tm2 ON tm1.tenant_id = tm2.tenant_id
      WHERE tm1.user_id = auth.uid() AND tm1.status = 'active'
        AND tm2.user_id = profiles.id
    )
  );

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND platform_role = (SELECT p.platform_role FROM public.profiles p WHERE p.id = auth.uid()));

-- 2. Tenants & Settings Policies
CREATE POLICY tenants_select_member_or_admin ON public.tenants
  FOR SELECT USING (public.is_active_tenant_member(id) OR public.is_platform_admin());

CREATE POLICY tenants_update_owner_or_admin ON public.tenants
  FOR UPDATE USING (
    public.auth_user_has_permission(id, 'settings.manage') OR public.is_platform_admin()
  );

CREATE POLICY tenant_settings_select_member ON public.tenant_settings
  FOR SELECT USING (public.is_active_tenant_member(tenant_id));

CREATE POLICY tenant_settings_update_manage ON public.tenant_settings
  FOR UPDATE USING (public.auth_user_has_permission(tenant_id, 'settings.manage'))
  WITH CHECK (public.auth_user_has_permission(tenant_id, 'settings.manage'));

-- 3. Branches Policies
CREATE POLICY branches_select_member ON public.branches
  FOR SELECT USING (public.is_active_tenant_member(tenant_id));

CREATE POLICY branches_manage ON public.branches
  FOR ALL USING (public.auth_user_has_permission(tenant_id, 'branches.manage'))
  WITH CHECK (public.auth_user_has_permission(tenant_id, 'branches.manage'));

-- 4. Permissions & Roles Catalog Policies
CREATE POLICY permissions_select_authenticated ON public.permissions
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY roles_select_system_or_tenant ON public.roles
  FOR SELECT USING (tenant_id IS NULL OR public.is_active_tenant_member(tenant_id) OR public.is_platform_admin());

CREATE POLICY roles_manage_tenant ON public.roles
  FOR ALL USING (tenant_id IS NOT NULL AND public.auth_user_has_permission(tenant_id, 'employees.manage'))
  WITH CHECK (tenant_id IS NOT NULL AND public.auth_user_has_permission(tenant_id, 'employees.manage'));

CREATE POLICY role_permissions_select_all ON public.role_permissions
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- 5. Tenant Memberships & Invitations Policies
CREATE POLICY memberships_select_member ON public.tenant_memberships
  FOR SELECT USING (user_id = auth.uid() OR public.is_active_tenant_member(tenant_id) OR public.is_platform_admin());

CREATE POLICY memberships_manage ON public.tenant_memberships
  FOR ALL USING (public.auth_user_has_permission(tenant_id, 'employees.manage'))
  WITH CHECK (public.auth_user_has_permission(tenant_id, 'employees.manage'));

CREATE POLICY invitations_select_member ON public.invitations
  FOR SELECT USING (public.is_active_tenant_member(tenant_id) OR email = (SELECT p.email FROM public.profiles p WHERE p.id = auth.uid()));

CREATE POLICY invitations_manage ON public.invitations
  FOR ALL USING (public.auth_user_has_permission(tenant_id, 'employees.manage'))
  WITH CHECK (public.auth_user_has_permission(tenant_id, 'employees.manage'));

-- 6. Catalog & Inventory Tenant-Isolated Policies
CREATE POLICY categories_select ON public.categories FOR SELECT USING (public.is_active_tenant_member(tenant_id));
CREATE POLICY categories_manage ON public.categories FOR ALL
  USING (public.auth_user_has_permission(tenant_id, 'inventory.manage'))
  WITH CHECK (public.auth_user_has_permission(tenant_id, 'inventory.manage'));

CREATE POLICY units_select ON public.units FOR SELECT USING (public.is_active_tenant_member(tenant_id));
CREATE POLICY units_manage ON public.units FOR ALL
  USING (public.auth_user_has_permission(tenant_id, 'inventory.manage'))
  WITH CHECK (public.auth_user_has_permission(tenant_id, 'inventory.manage'));

CREATE POLICY suppliers_select ON public.suppliers FOR SELECT USING (public.is_active_tenant_member(tenant_id));
CREATE POLICY suppliers_manage ON public.suppliers FOR ALL
  USING (public.auth_user_has_permission(tenant_id, 'suppliers.manage'))
  WITH CHECK (public.auth_user_has_permission(tenant_id, 'suppliers.manage'));

CREATE POLICY products_select ON public.products FOR SELECT USING (public.is_active_tenant_member(tenant_id));
CREATE POLICY products_manage ON public.products FOR ALL
  USING (public.auth_user_has_permission(tenant_id, 'inventory.manage'))
  WITH CHECK (public.auth_user_has_permission(tenant_id, 'inventory.manage'));

CREATE POLICY stock_locations_select ON public.stock_locations
  FOR SELECT USING (public.auth_user_can_access_branch(tenant_id, branch_id));
CREATE POLICY stock_locations_manage ON public.stock_locations
  FOR ALL USING (public.auth_user_has_permission(tenant_id, 'inventory.manage'))
  WITH CHECK (public.auth_user_has_permission(tenant_id, 'inventory.manage'));

CREATE POLICY inventory_balances_select ON public.inventory_balances
  FOR SELECT USING (public.auth_user_can_access_branch(tenant_id, branch_id));

CREATE POLICY stock_movements_select ON public.stock_movements
  FOR SELECT USING (public.auth_user_can_access_branch(tenant_id, branch_id));

CREATE POLICY stock_counts_select ON public.stock_counts
  FOR SELECT USING (public.auth_user_can_access_branch(tenant_id, branch_id));
CREATE POLICY stock_counts_manage ON public.stock_counts
  FOR ALL USING (public.auth_user_has_permission(tenant_id, 'inventory.adjust') AND public.auth_user_can_access_branch(tenant_id, branch_id))
  WITH CHECK (public.auth_user_has_permission(tenant_id, 'inventory.adjust') AND public.auth_user_can_access_branch(tenant_id, branch_id));

CREATE POLICY stock_count_items_select ON public.stock_count_items
  FOR SELECT USING (public.is_active_tenant_member(tenant_id));
CREATE POLICY stock_count_items_manage ON public.stock_count_items
  FOR ALL USING (public.auth_user_has_permission(tenant_id, 'inventory.adjust'))
  WITH CHECK (public.auth_user_has_permission(tenant_id, 'inventory.adjust'));

-- 7. Customers, Sales, Invoices, Payments & Returns Policies (Branch + Tenant Scoped)
CREATE POLICY customers_select ON public.customers FOR SELECT USING (public.is_active_tenant_member(tenant_id));
CREATE POLICY customers_manage ON public.customers FOR ALL
  USING (public.auth_user_has_permission(tenant_id, 'customers.manage') OR public.auth_user_has_permission(tenant_id, 'sales.create'))
  WITH CHECK (public.auth_user_has_permission(tenant_id, 'customers.manage') OR public.auth_user_has_permission(tenant_id, 'sales.create'));

CREATE POLICY sales_select ON public.sales
  FOR SELECT USING (public.auth_user_can_access_branch(tenant_id, branch_id));

CREATE POLICY sale_items_select ON public.sale_items
  FOR SELECT USING (public.is_active_tenant_member(tenant_id));

CREATE POLICY invoices_select ON public.invoices
  FOR SELECT USING (public.auth_user_can_access_branch(tenant_id, branch_id));

CREATE POLICY payments_select ON public.payments
  FOR SELECT USING (public.auth_user_can_access_branch(tenant_id, branch_id));
CREATE POLICY payments_reconcile_update ON public.payments
  FOR UPDATE USING (public.auth_user_has_permission(tenant_id, 'payments.reconcile') AND public.auth_user_can_access_branch(tenant_id, branch_id))
  WITH CHECK (public.auth_user_has_permission(tenant_id, 'payments.reconcile') AND public.auth_user_can_access_branch(tenant_id, branch_id));

CREATE POLICY returns_select ON public.returns
  FOR SELECT USING (public.auth_user_can_access_branch(tenant_id, branch_id));

CREATE POLICY return_items_select ON public.return_items
  FOR SELECT USING (public.is_active_tenant_member(tenant_id));

CREATE POLICY refunds_select ON public.refunds
  FOR SELECT USING (public.auth_user_can_access_branch(tenant_id, branch_id));

CREATE POLICY customer_ledger_select ON public.customer_ledger_entries
  FOR SELECT USING (public.is_active_tenant_member(tenant_id));

-- 8. Purchases, Expenses, Reconciliations & Employees Policies
CREATE POLICY purchase_orders_select ON public.purchase_orders
  FOR SELECT USING (public.auth_user_can_access_branch(tenant_id, branch_id));
CREATE POLICY purchase_orders_manage ON public.purchase_orders
  FOR ALL USING (public.auth_user_has_permission(tenant_id, 'purchases.manage') AND public.auth_user_can_access_branch(tenant_id, branch_id))
  WITH CHECK (public.auth_user_has_permission(tenant_id, 'purchases.manage') AND public.auth_user_can_access_branch(tenant_id, branch_id));

CREATE POLICY purchase_order_items_select ON public.purchase_order_items
  FOR SELECT USING (public.is_active_tenant_member(tenant_id));
CREATE POLICY purchase_order_items_manage ON public.purchase_order_items
  FOR ALL USING (public.auth_user_has_permission(tenant_id, 'purchases.manage'))
  WITH CHECK (public.auth_user_has_permission(tenant_id, 'purchases.manage'));

CREATE POLICY goods_receipts_select ON public.goods_receipts
  FOR SELECT USING (public.auth_user_can_access_branch(tenant_id, branch_id));

CREATE POLICY goods_receipt_items_select ON public.goods_receipt_items
  FOR SELECT USING (public.is_active_tenant_member(tenant_id));

CREATE POLICY supplier_ledger_select ON public.supplier_ledger_entries
  FOR SELECT USING (public.is_active_tenant_member(tenant_id));

CREATE POLICY expense_categories_select ON public.expense_categories
  FOR SELECT USING (public.is_active_tenant_member(tenant_id));
CREATE POLICY expense_categories_manage ON public.expense_categories
  FOR ALL USING (public.auth_user_has_permission(tenant_id, 'expenses.approve'))
  WITH CHECK (public.auth_user_has_permission(tenant_id, 'expenses.approve'));

CREATE POLICY expenses_select ON public.expenses
  FOR SELECT USING (public.auth_user_can_access_branch(tenant_id, branch_id));
CREATE POLICY expenses_insert ON public.expenses
  FOR INSERT WITH CHECK (
    public.auth_user_has_permission(tenant_id, 'expenses.create')
    AND public.auth_user_can_access_branch(tenant_id, branch_id)
  );
CREATE POLICY expenses_update ON public.expenses
  FOR UPDATE USING (
    public.auth_user_can_access_branch(tenant_id, branch_id)
    AND (
      (status = 'draft' AND created_by = auth.uid() AND public.auth_user_has_permission(tenant_id, 'expenses.create'))
      OR public.auth_user_has_permission(tenant_id, 'expenses.approve')
    )
  );

CREATE POLICY expense_attachments_select ON public.expense_attachments
  FOR SELECT USING (public.is_active_tenant_member(tenant_id));
CREATE POLICY expense_attachments_insert ON public.expense_attachments
  FOR INSERT WITH CHECK (public.auth_user_has_permission(tenant_id, 'expenses.create'));

CREATE POLICY payment_reconciliations_select ON public.payment_reconciliations
  FOR SELECT USING (public.auth_user_can_access_branch(tenant_id, branch_id));
CREATE POLICY payment_reconciliations_insert ON public.payment_reconciliations
  FOR INSERT WITH CHECK (
    public.auth_user_has_permission(tenant_id, 'payments.reconcile')
    AND public.auth_user_can_access_branch(tenant_id, branch_id)
  );

CREATE POLICY employee_profiles_select ON public.employee_profiles
  FOR SELECT USING (public.is_active_tenant_member(tenant_id));
CREATE POLICY employee_profiles_manage ON public.employee_profiles
  FOR ALL USING (public.auth_user_has_permission(tenant_id, 'employees.manage'))
  WITH CHECK (public.auth_user_has_permission(tenant_id, 'employees.manage'));

CREATE POLICY employee_shifts_select ON public.employee_shifts
  FOR SELECT USING (public.auth_user_can_access_branch(tenant_id, branch_id));
CREATE POLICY employee_shifts_manage ON public.employee_shifts
  FOR ALL USING (public.is_active_tenant_member(tenant_id) AND public.auth_user_can_access_branch(tenant_id, branch_id))
  WITH CHECK (public.is_active_tenant_member(tenant_id) AND public.auth_user_can_access_branch(tenant_id, branch_id));

-- 9. SaaS Subscriptions, Notifications, Support & Audit Policies
CREATE POLICY subscription_plans_public_read ON public.subscription_plans
  FOR SELECT USING (is_public = TRUE OR public.is_platform_admin());
CREATE POLICY subscription_plans_admin_manage ON public.subscription_plans
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

CREATE POLICY feature_limits_public_read ON public.feature_limits
  FOR SELECT USING (TRUE);
CREATE POLICY feature_limits_admin_manage ON public.feature_limits
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

CREATE POLICY subscriptions_select ON public.subscriptions
  FOR SELECT USING (public.is_active_tenant_member(tenant_id) OR public.is_platform_admin());
CREATE POLICY subscriptions_admin_manage ON public.subscriptions
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

CREATE POLICY billing_events_select ON public.billing_events
  FOR SELECT USING (public.auth_user_has_permission(tenant_id, 'billing.manage') OR public.is_platform_admin());
CREATE POLICY billing_events_admin_manage ON public.billing_events
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

CREATE POLICY announcements_read_published ON public.announcements
  FOR SELECT USING (is_published = TRUE OR public.is_platform_admin());
CREATE POLICY announcements_admin_manage ON public.announcements
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

CREATE POLICY notifications_select ON public.notifications
  FOR SELECT USING (
    (recipient_user_id = auth.uid())
    OR (recipient_user_id IS NULL AND tenant_id IS NOT NULL AND public.is_active_tenant_member(tenant_id))
    OR public.is_platform_admin()
  );
CREATE POLICY notifications_update_read ON public.notifications
  FOR UPDATE USING (
    (recipient_user_id = auth.uid())
    OR (recipient_user_id IS NULL AND tenant_id IS NOT NULL AND public.is_active_tenant_member(tenant_id))
  );

CREATE POLICY notification_prefs_own ON public.notification_preferences
  FOR ALL USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Audit logs: Read-only for tenant owners/auditors (own tenant) and platform admins; NO tenant user can edit/delete
CREATE POLICY audit_logs_select ON public.audit_logs
  FOR SELECT USING (
    public.is_platform_admin()
    OR (tenant_id IS NOT NULL AND public.auth_user_has_permission(tenant_id, 'reports.view_financial'))
  );
CREATE POLICY audit_logs_insert_authenticated ON public.audit_logs
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
    AND (tenant_id IS NULL OR public.is_active_tenant_member(tenant_id) OR public.is_platform_admin())
  );

-- Support tickets
CREATE POLICY support_tickets_select ON public.support_tickets
  FOR SELECT USING (public.is_active_tenant_member(tenant_id) OR public.is_platform_admin());
CREATE POLICY support_tickets_insert ON public.support_tickets
  FOR INSERT WITH CHECK (public.is_active_tenant_member(tenant_id) AND created_by = auth.uid());
CREATE POLICY support_tickets_update ON public.support_tickets
  FOR UPDATE USING (public.is_active_tenant_member(tenant_id) OR public.is_platform_admin());

CREATE POLICY support_messages_select ON public.support_ticket_messages
  FOR SELECT USING (public.is_active_tenant_member(tenant_id) OR public.is_platform_admin());
CREATE POLICY support_messages_insert ON public.support_ticket_messages
  FOR INSERT WITH CHECK (
    sender_user_id = auth.uid()
    AND (public.is_active_tenant_member(tenant_id) OR public.is_platform_admin())
  );

-- 10. Private Storage Buckets & Tenant Path Policies (<tenant_id>/<filename>)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('product-images', 'product-images', FALSE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('expense-receipts', 'expense-receipts', FALSE, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY storage_tenant_select ON storage.objects
  FOR SELECT USING (
    bucket_id IN ('product-images', 'expense-receipts')
    AND (storage.foldername(name))[1] IS NOT NULL
    AND public.is_active_tenant_member(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY storage_tenant_insert ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id IN ('product-images', 'expense-receipts')
    AND (storage.foldername(name))[1] IS NOT NULL
    AND public.is_active_tenant_member(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY storage_tenant_delete ON storage.objects
  FOR DELETE USING (
    bucket_id IN ('product-images', 'expense-receipts')
    AND (storage.foldername(name))[1] IS NOT NULL
    AND public.auth_user_has_permission(((storage.foldername(name))[1])::uuid, 'settings.manage')
  );
