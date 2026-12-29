-- =============================================================================
-- GANACSI PRO (J-SOM TECH) — MIGRATION 0009: SEED RBAC PERMISSIONS, ROLES & SAAS PLANS
-- =============================================================================

-- 1. Granular Permissions
INSERT INTO public.permissions (code, module, description_en, description_so)
VALUES
  ('sales.create', 'sales', 'Create POS sales and issue invoices/receipts', 'Samee iib cusub iyo rasiid'),
  ('sales.discount', 'sales', 'Apply line or invoice discounts', 'Samee qiimo dhimis'),
  ('sales.refund', 'sales', 'Process customer returns and refunds', 'Maamul alaab celinta iyo lacag celinta'),
  ('inventory.view', 'inventory', 'View product catalog and stock balances', 'Eeg alaabta iyo kaydka'),
  ('inventory.manage', 'inventory', 'Create, update, and archive products, categories, and units', 'Abuur oo wax ka beddel alaabta'),
  ('inventory.adjust', 'inventory', 'Record stock adjustments and physical stock counts', 'Samee sixitaan kayd iyo tirin'),
  ('inventory.transfer', 'inventory', 'Transfer stock between branches', 'U wareeji alaab laamaha dhexdooda'),
  ('customers.manage', 'customers', 'Manage customers, credit limits, and collect receivables', 'Maamul macaamiisha iyo deymaha'),
  ('suppliers.manage', 'suppliers', 'Manage suppliers and payable records', 'Maamul alaab-qeybiyeyaasha'),
  ('purchases.manage', 'purchases', 'Create purchase orders and receive supplier goods', 'Abuur dalab iibsi oo guddoon alaabta'),
  ('expenses.create', 'expenses', 'Record draft and operational expenses', 'Diiwaangeli kharashaadka'),
  ('expenses.approve', 'expenses', 'Approve or reject submitted expenses', 'Ansixi ama diid kharashaadka'),
  ('payments.reconcile', 'payments', 'Reconcile cash and mobile-money payment records', 'Hubi oo is-waafaji lacagaha'),
  ('employees.manage', 'employees', 'Invite staff, assign roles/branches, and manage profiles', 'Maamul shaqaalaha iyo awoodaha'),
  ('reports.view_operational', 'reports', 'View daily sales and inventory operational reports', 'Eeg warbixinada howl-maalmeedka'),
  ('reports.view_financial', 'reports', 'View profit estimates, debt aging, and audit logs', 'Eeg warbixinada maaliyadda iyo faa''iidada'),
  ('reports.export', 'reports', 'Export business reports to CSV or PDF', 'Dhoofi warbixinada CSV ama PDF'),
  ('branches.manage', 'branches', 'Create and configure business branches', 'Maamul laamaha ganacsiga'),
  ('settings.manage', 'settings', 'Update business settings, tax, currencies, and receipts', 'Maamul xogta iyo go''aamada ganacsiga'),
  ('billing.manage', 'billing', 'Manage SaaS subscription plan and view billing invoices', 'Maamul xirmada rukunka Ganacsi Pro')
ON CONFLICT (code) DO NOTHING;

-- 2. System Role Templates (tenant_id IS NULL)
INSERT INTO public.roles (tenant_id, code, name_en, name_so, is_system)
VALUES
  (NULL, 'owner', 'Business Owner', 'Mulkiilaha Ganacsiga', TRUE),
  (NULL, 'manager', 'Business Manager', 'Maamulaha Ganacsiga', TRUE),
  (NULL, 'branch_manager', 'Branch Manager', 'Maamulaha Laanta', TRUE),
  (NULL, 'cashier', 'Cashier / Sales Staff', 'Khasnaji / Iibiye', TRUE),
  (NULL, 'inventory_officer', 'Inventory Officer', 'Masuulka Kaydka', TRUE),
  (NULL, 'accountant', 'Accountant / Finance', 'Xisaabiye', TRUE),
  (NULL, 'auditor', 'Read-only Auditor', 'Kormeere Xisaabeed', TRUE)
ON CONFLICT DO NOTHING;

-- 3. Map Permissions to System Roles
-- Owner gets all permissions
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE r.tenant_id IS NULL AND r.code = 'owner'
ON CONFLICT DO NOTHING;

-- Manager gets operational & financial permissions except billing/settings ownership
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'sales.create', 'sales.discount', 'sales.refund',
  'inventory.view', 'inventory.manage', 'inventory.adjust', 'inventory.transfer',
  'customers.manage', 'suppliers.manage', 'purchases.manage',
  'expenses.create', 'expenses.approve', 'payments.reconcile',
  'employees.manage', 'reports.view_operational', 'reports.view_financial', 'reports.export'
)
WHERE r.tenant_id IS NULL AND r.code = 'manager'
ON CONFLICT DO NOTHING;

-- Branch Manager
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'sales.create', 'sales.discount', 'sales.refund',
  'inventory.view', 'inventory.manage', 'inventory.adjust', 'inventory.transfer',
  'customers.manage', 'purchases.manage', 'expenses.create',
  'reports.view_operational'
)
WHERE r.tenant_id IS NULL AND r.code = 'branch_manager'
ON CONFLICT DO NOTHING;

-- Cashier
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'sales.create', 'inventory.view', 'customers.manage'
)
WHERE r.tenant_id IS NULL AND r.code = 'cashier'
ON CONFLICT DO NOTHING;

-- Inventory Officer
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'inventory.view', 'inventory.manage', 'inventory.adjust', 'inventory.transfer',
  'suppliers.manage', 'purchases.manage', 'reports.view_operational'
)
WHERE r.tenant_id IS NULL AND r.code = 'inventory_officer'
ON CONFLICT DO NOTHING;

-- Accountant
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'inventory.view', 'customers.manage', 'suppliers.manage',
  'expenses.create', 'expenses.approve', 'payments.reconcile',
  'reports.view_operational', 'reports.view_financial', 'reports.export'
)
WHERE r.tenant_id IS NULL AND r.code = 'accountant'
ON CONFLICT DO NOTHING;

-- Read-only Auditor
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN (
  'inventory.view', 'reports.view_operational', 'reports.view_financial'
)
WHERE r.tenant_id IS NULL AND r.code = 'auditor'
ON CONFLICT DO NOTHING;

-- 4. J-Som Tech Configurable SaaS Subscription Plans (Section 19)
INSERT INTO public.subscription_plans (
  code, name_en, name_so, description_en, description_so,
  currency_code, monthly_price, annual_price, trial_days, grace_period_days, sort_order,
  features_en, features_so
)
VALUES
  (
    'starter',
    'Starter',
    'Bilow (Starter)',
    'Essential POS, product catalog, and customer debt tracking for single-location shops.',
    'Nidaamka iibka (POS), alaabta, iyo macaamiisha oo ku habboon dukaan hal xarun leh.',
    'USD', 15.00, 150.00, 14, 7, 1,
    ARRAY['1 Branch', 'Up to 2 Staff Users', 'POS & Printable Receipts', 'Product Management', 'Customer Debt Tracking', 'Basic Sales Reports'],
    ARRAY['1 Xarun (Laan)', 'Ilaa 2 Shaqaale', 'POS & Rasiid Daabacaad', 'Maamulka Alaabta', 'Raadraaca Deymaha Macaamiisha', 'Warbixinada Aasaasiga ah']
  ),
  (
    'growth',
    'Growth',
    'Koboc (Growth)',
    'Full inventory ledger, supplier purchasing, expense tracking, and analytics for growing businesses.',
    'Maamulka kaydka, alaab-qeybiyeyaasha, kharashaadka, iyo warbixino faahfaahsan.',
    'USD', 29.00, 290.00, 14, 7, 2,
    ARRAY['1 Branch', 'Up to 6 Staff Users', 'Full Inventory Ledger', 'Suppliers & Purchase Orders', 'Expense & Approval Workflow', 'Payment Reconciliation', 'Standard Analytics'],
    ARRAY['1 Xarun', 'Ilaa 6 Shaqaale', 'Diiwaanka Dhaqdhaqaaqa Kaydka', 'Alaab-qeybiyeyaasha & Iibsiga', 'Maamulka Kharashaadka', 'Hubinta Lacagaha (EVC/Zaad/Sahal)', 'Falanqeyn Dhammaystiran']
  ),
  (
    'business',
    'Business',
    'Ganacsi Weyn (Business)',
    'Multi-branch operations, inter-branch transfers, advanced financial reports, RBAC, and CSV/PDF exports.',
    'Maamulka laamo badan, wareejinta kaydka, warbixinada maaliyadda, iyo dhoofinta xogta.',
    'USD', 59.00, 590.00, 14, 10, 3,
    ARRAY['Up to 5 Branches', 'Up to 20 Staff Users', 'Inter-Branch Stock Transfers', 'All 15 Financial & Branch Reports', 'Granular Role Permissions', 'CSV & PDF Data Exports'],
    ARRAY['Ilaa 5 Laamood', 'Ilaa 20 Shaqaale', 'Wareejinta Alaabta Laamaha', '15 Warbixin Maaliyadeed & Laameed', 'Awoodaha Shaqaalaha oo Gaar ah', 'Dhoofinta CSV & PDF']
  ),
  (
    'enterprise',
    'Enterprise',
    'Shirkadaha Waaweyn (Enterprise)',
    'Custom branch and user limits, dedicated onboarding, priority J-Som Tech support, and executive oversight.',
    'Xaddid la''aan laamo iyo shaqaale, tababar gaar ah, iyo taageero degdeg ah oo J-Som Tech ah.',
    'USD', 129.00, 1290.00, 14, 14, 4,
    ARRAY['Custom Branches & Users', 'Advanced Consolidated Analytics', 'Dedicated Onboarding Specialist', 'Priority J-Som Tech Support', 'Full Audit Log Retention'],
    ARRAY['Laamo & Shaqaale Aan Xadidnayn', 'Warbixino Isku-dhafan oo Sare', 'Tababar & Hirgelin Gaar ah', 'Taageero Mudnaan Leh (J-Som Tech)', 'Kaydka Kormeerka oo Dhammaystiran']
  )
ON CONFLICT (code) DO NOTHING;

-- 5. Feature Limits per Plan
INSERT INTO public.feature_limits (
  plan_id, max_branches, max_users, max_products,
  allow_multi_branch, allow_suppliers_purchases, allow_expenses,
  allow_advanced_reports, allow_exports, allow_custom_roles, priority_support
)
SELECT
  sp.id,
  CASE sp.code WHEN 'starter' THEN 1 WHEN 'growth' THEN 1 WHEN 'business' THEN 5 ELSE 100 END,
  CASE sp.code WHEN 'starter' THEN 2 WHEN 'growth' THEN 6 WHEN 'business' THEN 20 ELSE 500 END,
  CASE sp.code WHEN 'starter' THEN 500 WHEN 'growth' THEN 3000 WHEN 'business' THEN 15000 ELSE 100000 END,
  sp.code IN ('business', 'enterprise'),
  sp.code IN ('growth', 'business', 'enterprise'),
  sp.code IN ('growth', 'business', 'enterprise'),
  sp.code IN ('business', 'enterprise'),
  sp.code IN ('business', 'enterprise'),
  sp.code IN ('business', 'enterprise'),
  sp.code = 'enterprise'
FROM public.subscription_plans sp
ON CONFLICT (plan_id) DO NOTHING;
