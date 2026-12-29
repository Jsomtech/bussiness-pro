# Ganacsi Pro — PostgreSQL Database Schema & Ledger Reference

All migrations reside in `supabase/migrations/` and enforce:
- `UUID` primary keys (`gen_random_uuid()`)
- `NUMERIC(14,2)` exact decimals for monetary columns paired with ISO `currency_code CHAR(3)` (never IEEE-754 floating-point)
- `NUMERIC(14,3)` quantities for inventory items
- `TIMESTAMPTZ` UTC timestamps (`created_at`, `updated_at`)
- Foreign keys, composite `(tenant_id, ...)` indexes, and `ENABLE ROW LEVEL SECURITY` on **all 41 tables**

---

## 1. Migration Order

| Migration | Scope |
| :--- | :--- |
| `0001_extensions_and_enums.sql` | `pgcrypto`, `citext`, domain enums, `set_updated_at()` trigger |
| `0002_platform_and_rbac.sql` | `profiles`, `tenants`, `tenant_settings`, `branches`, `permissions`, `roles`, `role_permissions`, `tenant_memberships`, `invitations` |
| `0003_catalog_and_inventory.sql` | `categories`, `units`, `suppliers`, `products`, `stock_locations`, `inventory_balances`, `stock_movements` (immutable), `stock_counts`, `stock_count_items` |
| `0004_sales_customers_and_payments.sql` | `customers`, `sales`, `sale_items`, `invoices`, `payments`, `returns`, `return_items`, `refunds`, `customer_ledger_entries` (immutable) |
| `0005_purchases_expenses_and_employees.sql` | `purchase_orders`, `purchase_order_items`, `goods_receipts` (idempotent), `goods_receipt_items`, `supplier_ledger_entries` (immutable), `expense_categories`, `expenses`, `expense_attachments`, `payment_reconciliations`, `employee_profiles`, `employee_shifts` |
| `0006_saas_notifications_and_system.sql` | `subscription_plans`, `feature_limits`, `subscriptions`, `billing_events`, `announcements`, `notifications`, `notification_preferences`, `audit_logs` (immutable), `support_tickets`, `support_ticket_messages` |
| `0007_atomic_rpc_functions.sql` | `is_platform_admin`, `is_active_tenant_member`, `auth_user_can_access_branch`, `auth_user_has_permission`, `bootstrap_new_tenant`, `complete_pos_sale`, `receive_purchase_order`, `adjust_or_transfer_stock`, `record_customer_payment`, `process_sale_return` |
| `0008_rls_policies_and_storage.sql` | Row-Level Security policies for all 41 tables + private storage buckets (`product-images`, `expense-receipts`) |
| `0009_seed_permissions_and_plans.sql` | 20 granular permission codes, 7 RBAC role templates, and 4 configurable J-Som Tech subscription plans (`starter`, `growth`, `business`, `enterprise`) |

---

## 2. Financial & Ledger Integrity Rules

1. **Stock Movement Ledger (`stock_movements`)**: Every stock change records `quantity_before`, `quantity_delta`, `quantity_after`, `unit_cost`, `reference_type`, `reference_id`, and `reason`. Protected by `trg_stock_movements_immutable`.
2. **Idempotent POS & Purchasing**: Both `complete_pos_sale` and `receive_purchase_order` check `(tenant_id, idempotency_key)` inside a transaction so network retries never deduct or add stock twice.
3. **Separate Purchases vs Operating Expenses**: Supplier inventory purchases flow through `purchase_orders` → `goods_receipts` → `inventory_balances` and only affect profit via `cost_of_goods_sold` when sold, preventing double-counting against `expenses`.
4. **Management Profit Estimates**:
   - `Gross Profit Estimate = Net Sales (Gross Sales − Refunds) − Cost of Goods Sold`
   - `Net Profit Estimate = Gross Profit Estimate − Recorded Approved Operating Expenses`
