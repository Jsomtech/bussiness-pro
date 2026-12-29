import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { cookies } from 'next/headers';
import { SANDBOX_COOKIE_NAME } from './config';
import { roundMoney, roundQuantity, calculateWeightedAverageCost } from '@/lib/finance/calculations';
import { calculateLandedCost, round2 } from '@/lib/finance/costing';

type Row = Record<string, unknown>;

interface SandboxAuthUser {
  id: string;
  email: string;
  password_hash: string;
  user_metadata: Record<string, unknown>;
  created_at: string;
}

interface SandboxDb {
  auth_users: SandboxAuthUser[];
  tables: Record<string, Row[]>;
}

const SANDBOX_DIR = path.join(process.cwd(), '.local-sandbox');
const SANDBOX_DB_PATH = path.join(SANDBOX_DIR, 'db.json');

function uuid(): string {
  return crypto.randomUUID();
}

function nowIso(): string {
  return new Date().toISOString();
}

function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(`ganacsi-local-salt:${password}`).digest('hex');
}

const ALL_PERMISSION_CODES = [
  ['sales.create', 'sales', 'Create POS sales and issue invoices/receipts', 'Samee iib cusub iyo rasiid'],
  ['sales.discount', 'sales', 'Apply line or invoice discounts', 'Samee qiimo dhimis'],
  ['sales.refund', 'sales', 'Process customer returns and refunds', 'Maamul alaab celinta iyo lacag celinta'],
  ['sales.override_min_price', 'sales', 'Authorize sales below minimum selling price', 'Ansixi iibka ka hooseeya qiimaha ugu yar'],
  ['inventory.view', 'inventory', 'View product catalog and stock balances', 'Eeg alaabta iyo kaydka'],
  ['inventory.manage', 'inventory', 'Create, update, and archive products, categories, and units', 'Abuur oo wax ka beddel alaabta'],
  ['inventory.adjust', 'inventory', 'Record stock adjustments and physical stock counts', 'Samee sixitaan kayd iyo tirin'],
  ['inventory.transfer', 'inventory', 'Transfer stock between branches', 'U wareeji alaab laamaha dhexdooda'],
  ['customers.manage', 'customers', 'Manage customers, credit limits, and collect receivables', 'Maamul macaamiisha iyo deymaha'],
  ['suppliers.manage', 'suppliers', 'Manage suppliers and payable records', 'Maamul alaab-qeybiyeyaasha'],
  ['purchases.manage', 'purchases', 'Create purchase orders and receive supplier goods', 'Abuur dalab iibsi oo guddoon alaabta'],
  ['expenses.create', 'expenses', 'Record draft and operational expenses', 'Diiwaangeli kharashaadka'],
  ['expenses.approve', 'expenses', 'Approve or reject submitted expenses', 'Ansixi ama diid kharashaadka'],
  ['payments.reconcile', 'payments', 'Reconcile cash and mobile-money payment records', 'Hubi oo is-waafaji lacagaha'],
  ['employees.manage', 'employees', 'Invite staff, assign roles/branches, and manage profiles', 'Maamul shaqaalaha iyo awoodaha'],
  ['reports.view_operational', 'reports', 'View daily sales and inventory operational reports', 'Eeg warbixinada howl-maalmeedka'],
  ['reports.view_financial', 'reports', 'View profit estimates, debt aging, and audit logs', 'Eeg warbixinada maaliyadda iyo faa\'iidada'],
  ['reports.export', 'reports', 'Export business reports to CSV or PDF', 'Dhoofi warbixinada CSV ama PDF'],
  ['branches.manage', 'branches', 'Create and configure business branches', 'Maamul laamaha ganacsiga'],
  ['settings.manage', 'settings', 'Update business settings, tax, currencies, and receipts', 'Maamul xogta iyo go\'aamada ganacsiga'],
  ['billing.manage', 'billing', 'Manage SaaS subscription plan and view billing invoices', 'Maamul xirmada rukunka Ganacsi Pro'],
] as const;

const ROLE_DEFS: Record<string, { name_en: string; name_so: string; perms: string[] }> = {
  owner: {
    name_en: 'Business Owner',
    name_so: 'Mulkiilaha Ganacsiga',
    perms: ALL_PERMISSION_CODES.map((p) => p[0]),
  },
  manager: {
    name_en: 'Business Manager',
    name_so: 'Maamulaha Ganacsiga',
    perms: [
      'sales.create', 'sales.discount', 'sales.refund', 'sales.override_min_price',
      'inventory.view', 'inventory.manage', 'inventory.adjust', 'inventory.transfer',
      'customers.manage', 'suppliers.manage', 'purchases.manage',
      'expenses.create', 'expenses.approve', 'payments.reconcile',
      'employees.manage', 'reports.view_operational', 'reports.view_financial', 'reports.export',
    ],
  },
  branch_manager: {
    name_en: 'Branch Manager',
    name_so: 'Maamulaha Laanta',
    perms: [
      'sales.create', 'sales.discount', 'sales.refund', 'sales.override_min_price',
      'inventory.view', 'inventory.manage', 'inventory.adjust', 'inventory.transfer',
      'customers.manage', 'purchases.manage', 'expenses.create', 'reports.view_operational',
    ],
  },
  cashier: {
    name_en: 'Cashier / Sales Staff',
    name_so: 'Khasnaji / Iibiye',
    perms: ['sales.create', 'inventory.view', 'customers.manage'],
  },
  inventory_officer: {
    name_en: 'Inventory Officer',
    name_so: 'Masuulka Kaydka',
    perms: [
      'inventory.view', 'inventory.manage', 'inventory.adjust', 'inventory.transfer',
      'suppliers.manage', 'purchases.manage', 'reports.view_operational',
    ],
  },
  accountant: {
    name_en: 'Accountant / Finance',
    name_so: 'Xisaabiye',
    perms: [
      'inventory.view', 'customers.manage', 'suppliers.manage',
      'expenses.create', 'expenses.approve', 'payments.reconcile',
      'reports.view_operational', 'reports.view_financial', 'reports.export',
    ],
  },
  auditor: {
    name_en: 'Read-only Auditor',
    name_so: 'Kormeere Xisaabeed',
    perms: ['inventory.view', 'reports.view_operational', 'reports.view_financial'],
  },
};

function createInitialSeedDb(): SandboxDb {
  const ts = nowIso();
  const permissions: Row[] = ALL_PERMISSION_CODES.map(([code, module, description_en, description_so]) => ({
    id: uuid(),
    code,
    module,
    description_en,
    description_so,
    created_at: ts,
  }));

  const permIdByCode = new Map(permissions.map((p) => [String(p.code), String(p.id)]));
  const roles: Row[] = [];
  const rolePermissions: Row[] = [];

  for (const [code, def] of Object.entries(ROLE_DEFS)) {
    const roleId = uuid();
    roles.push({
      id: roleId,
      tenant_id: null,
      code,
      name_en: def.name_en,
      name_so: def.name_so,
      is_system: true,
      created_at: ts,
      updated_at: ts,
    });
    for (const pCode of def.perms) {
      const pid = permIdByCode.get(pCode);
      if (pid) {
        rolePermissions.push({ id: uuid(), role_id: roleId, permission_id: pid, created_at: ts });
      }
    }
  }

  const starterId = uuid();
  const growthId = uuid();
  const businessId = uuid();
  const enterpriseId = uuid();

  const subscription_plans: Row[] = [
    {
      id: starterId,
      code: 'starter',
      name_en: 'Starter',
      name_so: 'Bilow (Starter)',
      description_en: 'Essential POS, product catalog, and customer debt tracking for single-location shops.',
      description_so: 'Nidaamka iibka (POS), alaabta, iyo macaamiisha oo ku habboon dukaan hal xarun leh.',
      currency_code: 'USD',
      monthly_price: 15,
      annual_price: 150,
      trial_days: 14,
      grace_period_days: 7,
      is_public: true,
      is_active: true,
      sort_order: 1,
      features_en: ['1 Branch', 'Up to 2 Staff Users', 'POS & Printable Receipts', 'Product Management', 'Customer Debt Tracking', 'Basic Sales Reports'],
      features_so: ['1 Xarun (Laan)', 'Ilaa 2 Shaqaale', 'POS & Rasiid Daabacaad', 'Maamulka Alaabta', 'Raadraaca Deymaha Macaamiisha', 'Warbixinada Aasaasiga ah'],
      created_at: ts,
      updated_at: ts,
    },
    {
      id: growthId,
      code: 'growth',
      name_en: 'Growth',
      name_so: 'Koboc (Growth)',
      description_en: 'Full inventory ledger, supplier purchasing, expense tracking, and analytics for growing businesses.',
      description_so: 'Maamulka kaydka, alaab-qeybiyeyaasha, kharashaadka, iyo warbixino faahfaahsan.',
      currency_code: 'USD',
      monthly_price: 29,
      annual_price: 290,
      trial_days: 14,
      grace_period_days: 7,
      is_public: true,
      is_active: true,
      sort_order: 2,
      features_en: ['1 Branch', 'Up to 6 Staff Users', 'Full Inventory Ledger', 'Suppliers & Purchase Orders', 'Expense & Approval Workflow', 'Payment Reconciliation', 'Standard Analytics'],
      features_so: ['1 Xarun', 'Ilaa 6 Shaqaale', 'Diiwaanka Dhaqdhaqaaqa Kaydka', 'Alaab-qeybiyeyaasha & Iibsiga', 'Maamulka Kharashaadka', 'Hubinta Lacagaha (EVC/Zaad/Sahal)', 'Falanqeyn Dhammaystiran'],
      created_at: ts,
      updated_at: ts,
    },
    {
      id: businessId,
      code: 'business',
      name_en: 'Business',
      name_so: 'Ganacsi Weyn (Business)',
      description_en: 'Multi-branch operations, inter-branch transfers, advanced financial reports, RBAC, and CSV/PDF exports.',
      description_so: 'Maamulka laamo badan, wareejinta kaydka, warbixinada maaliyadda, iyo dhoofinta xogta.',
      currency_code: 'USD',
      monthly_price: 59,
      annual_price: 590,
      trial_days: 14,
      grace_period_days: 10,
      is_public: true,
      is_active: true,
      sort_order: 3,
      features_en: ['Up to 5 Branches', 'Up to 20 Staff Users', 'Inter-Branch Stock Transfers', 'All 15 Financial & Branch Reports', 'Granular Role Permissions', 'CSV & PDF Data Exports'],
      features_so: ['Ilaa 5 Laamood', 'Ilaa 20 Shaqaale', 'Wareejinta Alaabta Laamaha', '15 Warbixin Maaliyadeed & Laameed', 'Awoodaha Shaqaalaha oo Gaar ah', 'Dhoofinta CSV & PDF'],
      created_at: ts,
      updated_at: ts,
    },
    {
      id: enterpriseId,
      code: 'enterprise',
      name_en: 'Enterprise',
      name_so: 'Shirkadaha Waaweyn (Enterprise)',
      description_en: 'Custom branch and user limits, dedicated onboarding, priority J-Som Tech support, and executive oversight.',
      description_so: 'Xaddid la\'aan laamo iyo shaqaale, tababar gaar ah, iyo taageero degdeg ah oo J-Som Tech ah.',
      currency_code: 'USD',
      monthly_price: 129,
      annual_price: 1290,
      trial_days: 14,
      grace_period_days: 14,
      is_public: true,
      is_active: true,
      sort_order: 4,
      features_en: ['Custom Branches & Users', 'Advanced Consolidated Analytics', 'Dedicated Onboarding Specialist', 'Priority J-Som Tech Support', 'Full Audit Log Retention'],
      features_so: ['Laamo & Shaqaale Aan Xadidnayn', 'Warbixino Isku-dhafan oo Sare', 'Tababar & Hirgelin Gaar ah', 'Taageero Mudnaan Leh (J-Som Tech)', 'Kaydka Kormeerka oo Dhammaystiran'],
      created_at: ts,
      updated_at: ts,
    },
  ];

  const feature_limits: Row[] = [
    { id: uuid(), plan_id: starterId, max_branches: 1, max_users: 2, max_products: 500, allow_multi_branch: false, allow_suppliers_purchases: false, allow_expenses: false, allow_advanced_reports: false, allow_exports: false, allow_custom_roles: false, priority_support: false },
    { id: uuid(), plan_id: growthId, max_branches: 1, max_users: 6, max_products: 3000, allow_multi_branch: false, allow_suppliers_purchases: true, allow_expenses: true, allow_advanced_reports: false, allow_exports: true, allow_custom_roles: false, priority_support: false },
    { id: uuid(), plan_id: businessId, max_branches: 5, max_users: 20, max_products: 15000, allow_multi_branch: true, allow_suppliers_purchases: true, allow_expenses: true, allow_advanced_reports: true, allow_exports: true, allow_custom_roles: true, priority_support: false },
    { id: uuid(), plan_id: enterpriseId, max_branches: 100, max_users: 500, max_products: 100000, allow_multi_branch: true, allow_suppliers_purchases: true, allow_expenses: true, allow_advanced_reports: true, allow_exports: true, allow_custom_roles: true, priority_support: true },
  ];

  return {
    auth_users: [],
    tables: {
      profiles: [],
      tenants: [],
      tenant_settings: [],
      branches: [],
      permissions,
      roles,
      role_permissions: rolePermissions,
      tenant_memberships: [],
      invitations: [],
      categories: [],
      units: [],
      suppliers: [],
      products: [],
      stock_locations: [],
      inventory_balances: [],
      stock_movements: [],
      stock_counts: [],
      stock_count_items: [],
      customers: [],
      sales: [],
      sale_items: [],
      invoices: [],
      payments: [],
      returns: [],
      return_items: [],
      refunds: [],
      customer_ledger_entries: [],
      purchase_orders: [],
      purchase_order_items: [],
      goods_receipts: [],
      goods_receipt_items: [],
      supplier_ledger_entries: [],
      expense_categories: [],
      expenses: [],
      expense_attachments: [],
      payment_reconciliations: [],
      employee_profiles: [],
      employee_shifts: [],
      subscription_plans,
      feature_limits,
      subscriptions: [],
      billing_events: [],
      announcements: [],
      notifications: [],
      notification_preferences: [],
      audit_logs: [],
      support_tickets: [],
      support_ticket_messages: [],
      product_cost_batches: [],
      product_import_jobs: [],
    },
  };
}

function loadDb(): SandboxDb {
  try {
    if (fs.existsSync(SANDBOX_DB_PATH)) {
      const raw = fs.readFileSync(SANDBOX_DB_PATH, 'utf8');
      return JSON.parse(raw) as SandboxDb;
    }
  } catch {
    // Re-initialize cleanly if corrupted
  }
  const fresh = createInitialSeedDb();
  saveDb(fresh);
  return fresh;
}

function saveDb(db: SandboxDb): void {
  fs.mkdirSync(SANDBOX_DIR, { recursive: true });
  fs.writeFileSync(SANDBOX_DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}

export function resetLocalSandboxDb(): void {
  const fresh = createInitialSeedDb();
  saveDb(fresh);
}

function ensureTable(db: SandboxDb, table: string): Row[] {
  if (!db.tables[table]) db.tables[table] = [];
  return db.tables[table];
}

// Foreign-key mapping for automatic PostgREST nested select hydration
const MANY_TO_ONE_FK: Record<string, Record<string, string>> = {
  tenant_memberships: { tenants: 'tenant_id', roles: 'role_id', branches: 'default_branch_id', profiles: 'user_id' },
  role_permissions: { permissions: 'permission_id', roles: 'role_id' },
  subscriptions: { tenants: 'tenant_id', subscription_plans: 'plan_id' },
  billing_events: { tenants: 'tenant_id', subscriptions: 'subscription_id', subscription_plans: 'plan_id' },
  products: { categories: 'category_id', units: 'unit_id', suppliers: 'supplier_id' },
  inventory_balances: { products: 'product_id', branches: 'branch_id' },
  stock_movements: { products: 'product_id', branches: 'branch_id' },
  sales: { customers: 'customer_id', branches: 'branch_id', profiles: 'cashier_id' },
  sale_items: { sales: 'sale_id', products: 'product_id' },
  purchase_orders: { suppliers: 'supplier_id', branches: 'branch_id' },
  purchase_order_items: { purchase_orders: 'purchase_order_id', products: 'product_id' },
  expenses: { expense_categories: 'category_id', branches: 'branch_id' },
  employee_profiles: { branches: 'branch_id' },
  support_tickets: { tenants: 'tenant_id' },
  product_cost_batches: { products: 'product_id', suppliers: 'supplier_id', branches: 'branch_id' },
};

const ONE_TO_MANY_CHILD_FK: Record<string, Record<string, string>> = {
  subscription_plans: { feature_limits: 'plan_id' },
  sales: { sale_items: 'sale_id', payments: 'sale_id' },
  purchase_orders: { purchase_order_items: 'purchase_order_id' },
};

interface ParsedRelation {
  key: string;       // table key in output object (e.g. 'branches', 'products')
  tableName: string; // actual table name
  inner: boolean;
  subSelect: string;
}

function parseTopLevelRelations(selectStr: string): ParsedRelation[] {
  const relations: ParsedRelation[] = [];
  let i = 0;
  const s = selectStr.trim();

  while (i < s.length) {
    while (i < s.length && /[\s,]/.test(s[i])) i++;
    if (i >= s.length) break;

    const start = i;
    while (i < s.length && s[i] !== ',' && s[i] !== '(') i++;
    const token = s.slice(start, i).trim();

    if (i < s.length && s[i] === '(') {
      let depth = 1;
      const bodyStart = ++i;
      while (i < s.length && depth > 0) {
        if (s[i] === '(') depth++;
        else if (s[i] === ')') depth--;
        i++;
      }
      const subSelect = s.slice(bodyStart, i - 1).trim();
      const [rawTable, modifier] = token.split('!');
      const tableName = rawTable.includes(':') ? rawTable.split(':')[1] : rawTable;
      const outputKey = rawTable.includes(':') ? rawTable.split(':')[0] : rawTable;
      relations.push({
        key: outputKey.trim(),
        tableName: tableName.trim(),
        inner: modifier === 'inner',
        subSelect,
      });
    } else {
      i++;
    }
  }

  return relations;
}

function hydrateRow(db: SandboxDb, table: string, row: Row, selectStr: string): Row | null {
  const out: Row = { ...row };
  const rels = parseTopLevelRelations(selectStr);

  for (const rel of rels) {
    const m2oFk = MANY_TO_ONE_FK[table]?.[rel.tableName];
    const o2mFk = ONE_TO_MANY_CHILD_FK[table]?.[rel.tableName];

    if (m2oFk) {
      const fkVal = row[m2oFk];
      const match = fkVal
        ? ensureTable(db, rel.tableName).find((r) => r.id === fkVal) || null
        : null;
      if (rel.inner && !match) return null;
      out[rel.key] = match ? hydrateRow(db, rel.tableName, match, rel.subSelect) : null;
    } else if (o2mFk) {
      const children = ensureTable(db, rel.tableName)
        .filter((r) => r[o2mFk] === row.id)
        .map((c) => hydrateRow(db, rel.tableName, c, rel.subSelect))
        .filter((c): c is Row => c !== null);
      if (rel.inner && children.length === 0) return null;
      out[rel.key] = children;
    }
  }

  return out;
}

class SandboxQueryBuilder {
  private table: string;
  private mode: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
  private selectStr = '*';
  private selectOptions: { count?: string; head?: boolean } = {};
  private payload: Row | Row[] | null = null;
  private upsertOnConflict?: string;
  private filters: ((r: Row) => boolean)[] = [];
  private orderBy: { col: string; ascending: boolean } | null = null;
  private limitVal: number | null = null;
  private singleMode: 'none' | 'single' | 'maybeSingle' = 'none';

  constructor(table: string) {
    this.table = table;
  }

  select(columns = '*', options?: { count?: string; head?: boolean }) {
    this.selectStr = columns;
    if (options) this.selectOptions = options;
    return this;
  }

  insert(values: Row | Row[]) {
    this.mode = 'insert';
    this.payload = values;
    return this;
  }

  update(values: Row) {
    this.mode = 'update';
    this.payload = values;
    return this;
  }

  upsert(values: Row | Row[], options?: { onConflict?: string }) {
    this.mode = 'upsert';
    this.payload = values;
    this.upsertOnConflict = options?.onConflict;
    return this;
  }

  delete() {
    this.mode = 'delete';
    return this;
  }

  eq(col: string, val: unknown) {
    this.filters.push((r) => r[col] === val);
    return this;
  }

  neq(col: string, val: unknown) {
    this.filters.push((r) => r[col] !== val);
    return this;
  }

  gt(col: string, val: unknown) {
    this.filters.push((r) => Number(r[col]) > Number(val));
    return this;
  }

  gte(col: string, val: unknown) {
    this.filters.push((r) => String(r[col] ?? '') >= String(val));
    return this;
  }

  lt(col: string, val: unknown) {
    this.filters.push((r) => Number(r[col]) < Number(val));
    return this;
  }

  lte(col: string, val: unknown) {
    this.filters.push((r) => String(r[col] ?? '') <= String(val));
    return this;
  }

  in(col: string, vals: unknown[]) {
    this.filters.push((r) => vals.includes(r[col]));
    return this;
  }

  is(col: string, val: unknown) {
    this.filters.push((r) => (val === null ? r[col] === null || r[col] === undefined : r[col] === val));
    return this;
  }

  order(col: string, opts?: { ascending?: boolean }) {
    this.orderBy = { col, ascending: opts?.ascending !== false };
    return this;
  }

  limit(n: number) {
    this.limitVal = n;
    return this;
  }

  single() {
    this.singleMode = 'single';
    return this;
  }

  maybeSingle() {
    this.singleMode = 'maybeSingle';
    return this;
  }

  private execute(): { data: unknown; error: { message: string } | null; count: number | null } {
    const db = loadDb();
    const rows = ensureTable(db, this.table);
    const ts = nowIso();

    if (this.mode === 'insert') {
      const incoming = Array.isArray(this.payload) ? this.payload : [this.payload || {}];
      const created: Row[] = incoming.map((item) => {
        const defaults: Row = {
          id: item.id || uuid(),
          created_at: item.created_at || ts,
          updated_at: item.updated_at || ts,
        };
        if (this.table === 'customers') {
          defaults.credit_limit = item.credit_limit ?? 0;
          defaults.total_purchases = item.total_purchases ?? 0;
          defaults.total_paid = item.total_paid ?? 0;
          defaults.outstanding_balance = item.outstanding_balance ?? 0;
          defaults.is_active = item.is_active ?? true;
          defaults.registered_at = item.registered_at ?? ts;
        }
        if (this.table === 'suppliers') {
          defaults.total_purchased = item.total_purchased ?? 0;
          defaults.total_paid = item.total_paid ?? 0;
          defaults.outstanding_balance = item.outstanding_balance ?? 0;
          defaults.is_active = item.is_active ?? true;
        }
        if (this.table === 'products') {
          defaults.track_inventory = item.track_inventory ?? true;
          defaults.status = item.status ?? 'active';
        }
        if (this.table === 'categories' || this.table === 'branches') {
          defaults.is_active = item.is_active ?? true;
        }
        if (this.table === 'payments') {
          defaults.paid_at = item.paid_at ?? ts;
        }
        if (this.table === 'notifications') {
          defaults.is_read = item.is_read ?? false;
        }
        if (this.table === 'purchase_order_items') {
          defaults.received_quantity = item.received_quantity ?? 0;
        }
        if (this.table === 'employee_shifts') {
          defaults.clock_in_at = item.clock_in_at ?? ts;
          defaults.clock_out_at = item.clock_out_at ?? null;
        }
        return { ...defaults, ...item };
      });

      rows.push(...created);
      saveDb(db);
      return this.formatResult(created, created.length);
    }

    if (this.mode === 'upsert') {
      const incoming = Array.isArray(this.payload) ? this.payload : [this.payload || {}];
      const conflictCols = (this.upsertOnConflict || 'id').split(',').map((s) => s.trim());
      const affected: Row[] = [];
      for (const item of incoming) {
        const idx = rows.findIndex((existing) =>
          conflictCols.every((c) => existing[c] !== undefined && existing[c] === item[c])
        );
        if (idx >= 0) {
          rows[idx] = { ...rows[idx], ...item, updated_at: ts };
          affected.push(rows[idx]);
        } else {
          const rec = { id: uuid(), created_at: ts, updated_at: ts, ...item };
          rows.push(rec);
          affected.push(rec);
        }
      }
      saveDb(db);
      return this.formatResult(affected, affected.length);
    }

    if (this.mode === 'update') {
      const patch = (this.payload as Row) || {};
      const updated: Row[] = [];
      for (let i = 0; i < rows.length; i++) {
        if (this.filters.every((fn) => fn(rows[i]))) {
          rows[i] = { ...rows[i], ...patch, updated_at: ts };
          updated.push(rows[i]);
        }
      }
      saveDb(db);
      return this.formatResult(updated, updated.length);
    }

    if (this.mode === 'delete') {
      const kept: Row[] = [];
      const removed: Row[] = [];
      for (const r of rows) {
        if (this.filters.every((fn) => fn(r))) removed.push(r);
        else kept.push(r);
      }
      db.tables[this.table] = kept;
      saveDb(db);
      return this.formatResult(removed, removed.length);
    }

    // SELECT mode
    let matched = rows.filter((r) => this.filters.every((fn) => fn(r)));
    let hydrated = matched
      .map((r) => hydrateRow(db, this.table, r, this.selectStr))
      .filter((r): r is Row => r !== null);

    if (this.orderBy) {
      const { col, ascending } = this.orderBy;
      hydrated.sort((a, b) => {
        const va = a[col];
        const vb = b[col];
        if (va === vb) return 0;
        if (va === null || va === undefined) return 1;
        if (vb === null || vb === undefined) return -1;
        const cmp =
          typeof va === 'number' && typeof vb === 'number'
            ? va - vb
            : typeof va === 'boolean' && typeof vb === 'boolean'
              ? Number(va) - Number(vb)
              : String(va).localeCompare(String(vb));
        return ascending ? cmp : -cmp;
      });
    }

    const totalCount = hydrated.length;
    if (this.limitVal !== null) {
      hydrated = hydrated.slice(0, this.limitVal);
    }

    if (this.selectOptions.head) {
      return { data: null, error: null, count: totalCount };
    }

    return this.formatResult(hydrated, totalCount);
  }

  private formatResult(rows: Row[], totalCount: number) {
    if (this.singleMode === 'single') {
      if (rows.length === 0) {
        return { data: null, error: { message: 'Record not found' }, count: 0 };
      }
      return { data: rows[0], error: null, count: 1 };
    }
    if (this.singleMode === 'maybeSingle') {
      return { data: rows[0] ?? null, error: null, count: rows.length };
    }
    return {
      data: rows,
      error: null,
      count: this.selectOptions.count ? totalCount : null,
    };
  }

  // Make the builder directly awaitable just like Supabase PostgrestBuilder
  then<TResult1 = unknown, TResult2 = never>(
    onfulfilled?: ((value: { data: unknown; error: { message: string } | null; count: number | null }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return Promise.resolve(this.execute()).then(onfulfilled, onrejected);
  }
}

function getCurrentSandboxUserId(): string | null {
  try {
    return cookies().get(SANDBOX_COOKIE_NAME)?.value || null;
  } catch {
    return null;
  }
}

function executeSandboxRpc(
  fnName: string,
  args: Record<string, unknown> = {}
): { data: unknown; error: { message: string } | null } {
  const db = loadDb();
  const userId = getCurrentSandboxUserId();
  const ts = nowIso();

  if (!userId) {
    return { data: null, error: { message: 'Authentication required.' } };
  }

  if (fnName === 'bootstrap_new_tenant') {
    const ownerRole = ensureTable(db, 'roles').find((r) => r.tenant_id === null && r.code === 'owner');
    const planCode = String(args.p_plan_code || 'growth');
    const plan = ensureTable(db, 'subscription_plans').find((p) => p.code === planCode) ||
      ensureTable(db, 'subscription_plans')[0];

    const tenantId = uuid();
    const branchId = uuid();
    const locationId = uuid();
    const currency = String(args.p_currency || 'USD').toUpperCase();
    const language = args.p_language === 'en' ? 'en' : 'so';

    ensureTable(db, 'tenants').push({
      id: tenantId,
      name: String(args.p_business_name || 'My Business').trim(),
      slug: String(args.p_slug || `biz-${Date.now()}`).toLowerCase(),
      business_category: String(args.p_category || 'retail_shop'),
      owner_user_id: userId,
      country_code: String(args.p_country_code || 'SO'),
      city: String(args.p_city || 'Baidoa'),
      address: args.p_address || null,
      phone: args.p_phone || null,
      email: args.p_email || null,
      default_currency: currency,
      default_language: language,
      timezone: 'Africa/Mogadishu',
      status: 'trial',
      onboarding_completed: false,
      onboarding_step: 7,
      created_at: ts,
      updated_at: ts,
    });

    ensureTable(db, 'tenant_settings').push({
      id: uuid(),
      tenant_id: tenantId,
      supported_currencies: [currency, 'SOS'],
      enabled_payment_methods: ['cash', 'evc_plus', 'zaad', 'sahal', 'bank_transfer'],
      tax_enabled: false,
      default_tax_rate: 0,
      invoice_prefix: 'INV',
      next_invoice_number: 1,
      purchase_prefix: 'PO',
      next_purchase_number: 1,
      receipt_header: null,
      receipt_footer: 'Mahadsanid! Ganacsi Wanaagsan — Powered by Ganacsi Pro',
      receipt_show_logo: true,
      expense_approval_threshold: 500,
      large_discount_alert_percent: 20,
      low_stock_notifications: true,
      allow_negative_stock: false,
      created_at: ts,
      updated_at: ts,
    });

    ensureTable(db, 'branches').push({
      id: branchId,
      tenant_id: tenantId,
      name: String(args.p_first_branch_name || 'Main Branch'),
      code: 'MAIN',
      city: String(args.p_city || 'Baidoa'),
      address: args.p_address || null,
      phone: args.p_phone || null,
      manager_user_id: userId,
      is_main: true,
      is_active: true,
      created_at: ts,
      updated_at: ts,
    });

    ensureTable(db, 'stock_locations').push({
      id: locationId,
      tenant_id: tenantId,
      branch_id: branchId,
      name: 'Main Store',
      is_default: true,
      is_active: true,
      created_at: ts,
      updated_at: ts,
    });

    ensureTable(db, 'tenant_memberships').push({
      id: uuid(),
      tenant_id: tenantId,
      user_id: userId,
      role_id: ownerRole?.id,
      role_code: 'owner',
      default_branch_id: branchId,
      can_access_all_branches: true,
      allowed_branch_ids: [branchId],
      status: 'active',
      joined_at: ts,
      created_at: ts,
      updated_at: ts,
    });

    const profile = ensureTable(db, 'profiles').find((p) => p.id === userId);
    if (profile) {
      profile.default_tenant_id = tenantId;
      profile.preferred_language = language;
    }

    // Seed standard units, categories, and expense categories matching migration 0007
    const unitSeeds = [
      ['Piece / Xabbad', 'pcs', false],
      ['Kilogram / Kiilo', 'kg', true],
      ['Box / Kartoon', 'box', false],
      ['Liter / Liitar', 'L', true],
      ['Sack / Jawaan', 'bag', false],
    ] as const;
    for (const [name, abbreviation, allow_decimal] of unitSeeds) {
      ensureTable(db, 'units').push({ id: uuid(), tenant_id: tenantId, name, abbreviation, allow_decimal, created_at: ts });
    }

    const catSeeds = [
      ['Raashin & Cunto (Groceries)', 'Daily staple foods and beverages'],
      ['Qalabka Korontada (Electronics)', 'Devices, accessories, and electrical items'],
      ['Dhar & Kabo (Apparel)', 'Clothing, textiles, and footwear'],
      ['Daawo & Caafimaad (Pharmacy)', 'Health and personal care products'],
      ['Guud (General)', 'General merchandise'],
    ] as const;
    for (const [name, description] of catSeeds) {
      ensureTable(db, 'categories').push({ id: uuid(), tenant_id: tenantId, name, description, is_active: true, created_at: ts });
    }

    const expCatSeeds = [
      ['rent', 'Rent', 'Kiro'],
      ['electricity', 'Electricity', 'Koronto'],
      ['internet', 'Internet', 'Internet & Isgaarsiin'],
      ['transportation', 'Transportation', 'Gaadiid & Xamuul'],
      ['salaries', 'Salaries', 'Mushahar'],
      ['maintenance', 'Maintenance', 'Dayactir'],
      ['marketing', 'Marketing', 'Suuqgeyn'],
      ['supplies', 'Supplies', 'Agabka Xafiiska & Dukaanka'],
      ['other', 'Other', 'Kharashyo Kale'],
    ] as const;
    for (const [code, name_en, name_so] of expCatSeeds) {
      ensureTable(db, 'expense_categories').push({
        id: uuid(),
        tenant_id: tenantId,
        code,
        name_en,
        name_so,
        is_system: true,
        is_active: true,
        created_at: ts,
      });
    }

    if (plan) {
      const trialDays = Number(plan.trial_days || 14);
      const endIso = new Date(Date.now() + trialDays * 86400000).toISOString();
      const subId = uuid();
      ensureTable(db, 'subscriptions').push({
        id: subId,
        tenant_id: tenantId,
        plan_id: plan.id,
        billing_interval: 'monthly',
        status: 'trialing',
        currency_code: 'USD',
        unit_price: Number(plan.monthly_price || 29),
        trial_starts_at: ts,
        trial_ends_at: endIso,
        current_period_start: ts,
        current_period_end: endIso,
        created_at: ts,
        updated_at: ts,
      });
      ensureTable(db, 'billing_events').push({
        id: uuid(),
        tenant_id: tenantId,
        subscription_id: subId,
        plan_id: plan.id,
        invoice_number: `SUB-${tenantId.replace(/-/g, '').slice(0, 8).toUpperCase()}-001`,
        event_type: 'trial_started',
        billing_interval: 'monthly',
        currency_code: 'USD',
        amount: 0,
        payment_status: 'waived',
        period_start: ts,
        period_end: endIso,
        notes: 'Free trial initialized during workspace onboarding',
        created_at: ts,
      });
    }

    ensureTable(db, 'audit_logs').push({
      id: uuid(),
      tenant_id: tenantId,
      branch_id: branchId,
      actor_user_id: userId,
      actor_role: 'owner',
      is_platform_support_access: false,
      action: 'tenant.created',
      entity_type: 'tenants',
      entity_id: tenantId,
      metadata: { name: args.p_business_name },
      created_at: ts,
    });

    saveDb(db);
    return { data: { tenant_id: tenantId, branch_id: branchId, stock_location_id: locationId }, error: null };
  }

  if (fnName === 'adjust_or_transfer_stock') {
    const tenantId = String(args.p_tenant_id);
    const branchId = String(args.p_branch_id);
    const productId = String(args.p_product_id);
    const movementType = String(args.p_movement_type);
    const qty = roundQuantity(Number(args.p_quantity || 0));
    const reason = String(args.p_reason || '').trim();
    const destBranchId = args.p_destination_branch_id ? String(args.p_destination_branch_id) : null;

    if (qty <= 0 || !reason) {
      return { data: null, error: { message: 'Positive quantity and reason are required.' } };
    }

    const product = ensureTable(db, 'products').find((p) => p.id === productId && p.tenant_id === tenantId);
    if (!product) return { data: null, error: { message: 'Product not found.' } };

    const settings = ensureTable(db, 'tenant_settings').find((s) => s.tenant_id === tenantId);
    const balances = ensureTable(db, 'inventory_balances');
    let srcInv = balances.find((b) => b.tenant_id === tenantId && b.branch_id === branchId && b.product_id === productId);
    const srcBefore = Number(srcInv?.quantity_on_hand || 0);
    const unitCost = Number(srcInv?.average_unit_cost || product.purchase_price || 0);

    const delta = ['initial_stock', 'adjustment_in'].includes(movementType) ? qty : -qty;
    if (delta < 0 && !settings?.allow_negative_stock && srcBefore < qty) {
      return { data: null, error: { message: `Insufficient stock in branch (available: ${srcBefore}).` } };
    }

    const srcAfter = roundQuantity(srcBefore + delta);
    if (!srcInv) {
      srcInv = {
        id: uuid(),
        tenant_id: tenantId,
        branch_id: branchId,
        product_id: productId,
        quantity_on_hand: srcAfter,
        reserved_quantity: 0,
        average_unit_cost: unitCost,
        currency_code: product.currency_code || 'USD',
        last_movement_at: ts,
        created_at: ts,
        updated_at: ts,
      };
      balances.push(srcInv);
    } else {
      srcInv.quantity_on_hand = srcAfter;
      srcInv.last_movement_at = ts;
      srcInv.updated_at = ts;
    }

    ensureTable(db, 'stock_movements').push({
      id: uuid(),
      tenant_id: tenantId,
      branch_id: branchId,
      product_id: productId,
      movement_type: movementType,
      quantity_delta: delta,
      quantity_before: srcBefore,
      quantity_after: srcAfter,
      unit_cost: unitCost,
      currency_code: product.currency_code || 'USD',
      counterparty_branch_id: destBranchId,
      reason,
      created_by: userId,
      created_at: ts,
    });

    if (movementType === 'transfer_out' && destBranchId) {
      let dstInv = balances.find((b) => b.tenant_id === tenantId && b.branch_id === destBranchId && b.product_id === productId);
      const dstBefore = Number(dstInv?.quantity_on_hand || 0);
      const dstAfter = roundQuantity(dstBefore + qty);
      if (!dstInv) {
        balances.push({
          id: uuid(),
          tenant_id: tenantId,
          branch_id: destBranchId,
          product_id: productId,
          quantity_on_hand: dstAfter,
          reserved_quantity: 0,
          average_unit_cost: unitCost,
          currency_code: product.currency_code || 'USD',
          last_movement_at: ts,
          created_at: ts,
          updated_at: ts,
        });
      } else {
        dstInv.quantity_on_hand = dstAfter;
        dstInv.last_movement_at = ts;
        dstInv.updated_at = ts;
      }

      ensureTable(db, 'stock_movements').push({
        id: uuid(),
        tenant_id: tenantId,
        branch_id: destBranchId,
        product_id: productId,
        movement_type: 'transfer_in',
        quantity_delta: qty,
        quantity_before: dstBefore,
        quantity_after: dstAfter,
        unit_cost: unitCost,
        currency_code: product.currency_code || 'USD',
        counterparty_branch_id: branchId,
        reason,
        created_by: userId,
        created_at: ts,
      });
    }

    ensureTable(db, 'audit_logs').push({
      id: uuid(),
      tenant_id: tenantId,
      branch_id: branchId,
      actor_user_id: userId,
      is_platform_support_access: false,
      action: `inventory.${movementType}`,
      entity_type: 'products',
      entity_id: productId,
      metadata: { quantity: qty, reason },
      created_at: ts,
    });

    saveDb(db);
    return { data: { product_id: productId, quantity_before: srcBefore, quantity_after: srcAfter }, error: null };
  }

  if (fnName === 'complete_pos_sale') {
    const tenantId = String(args.p_tenant_id);
    const branchId = String(args.p_branch_id);
    const customerId = args.p_customer_id ? String(args.p_customer_id) : null;
    const items = (args.p_items as Array<{ product_id: string; quantity: number; unit_price: number; line_discount?: number }>) || [];
    const payments = (args.p_payments as Array<{ payment_method: string; amount: number; transaction_reference?: string; payer_phone?: string }>) || [];
    const discountAmount = roundMoney(Number(args.p_discount_amount || 0));
    const taxAmount = roundMoney(Number(args.p_tax_amount || 0));
    const idemKey = String(args.p_idempotency_key || uuid());

    const sales = ensureTable(db, 'sales');
    const existing = sales.find((s) => s.tenant_id === tenantId && s.idempotency_key === idemKey);
    if (existing) {
      return {
        data: {
          sale_id: existing.id,
          invoice_number: existing.invoice_number,
          total_amount: existing.total_amount,
          amount_paid: existing.amount_paid,
          balance_due: existing.balance_due,
          status: existing.status,
          idempotent_replay: true,
        },
        error: null,
      };
    }

    const tenant = ensureTable(db, 'tenants').find((t) => t.id === tenantId);
    const settings = ensureTable(db, 'tenant_settings').find((s) => s.tenant_id === tenantId);
    if (!tenant || !settings) return { data: null, error: { message: 'Tenant workspace not found.' } };

    let subtotal = 0;
    for (const it of items) {
      subtotal = roundMoney(subtotal + roundMoney(it.quantity * it.unit_price) - roundMoney(it.line_discount || 0));
    }

    const total = roundMoney(subtotal - discountAmount + taxAmount);
    const paidRaw = payments.reduce((sum, p) => roundMoney(sum + Math.max(0, Number(p.amount || 0))), 0);
    const paid = roundMoney(Math.min(total, paidRaw));
    const balanceDue = roundMoney(total - paid);
    const discountPct = subtotal > 0 ? roundMoney((discountAmount / subtotal) * 100) : 0;

    if (balanceDue > 0 && !customerId) {
      return { data: null, error: { message: 'Customer selection is required for credit or partial-payment sales.' } };
    }

    // Validate stock availability before mutating
    const balances = ensureTable(db, 'inventory_balances');
    const products = ensureTable(db, 'products');
    for (const it of items) {
      const prod = products.find((p) => p.id === it.product_id && p.tenant_id === tenantId);
      if (!prod) return { data: null, error: { message: 'Product does not belong to this workspace.' } };
      const inv = balances.find((b) => b.tenant_id === tenantId && b.branch_id === branchId && b.product_id === prod.id);
      const avail = Number(inv?.quantity_on_hand || 0);
      if (prod.track_inventory !== false && !settings.allow_negative_stock && avail < it.quantity) {
        return {
          data: null,
          error: { message: `Insufficient stock for "${prod.name}" (available: ${avail}, requested: ${it.quantity}).` },
        };
      }
    }

    const seq = Number(settings.next_invoice_number || 1);
    const invoiceNum = `${settings.invoice_prefix || 'INV'}-${String(seq).padStart(6, '0')}`;
    settings.next_invoice_number = seq + 1;

    const saleId = uuid();
    const status = balanceDue === 0 ? 'completed' : paid > 0 ? 'partially_paid' : 'credit';
    const currency = String(tenant.default_currency || 'USD');

    let cogs = 0;
    for (const it of items) {
      const prod = products.find((p) => p.id === it.product_id && p.tenant_id === tenantId)!;
      let inv = balances.find((b) => b.tenant_id === tenantId && b.branch_id === branchId && b.product_id === prod.id);
      const qtyBefore = Number(inv?.quantity_on_hand || 0);
      const unitCost = Number(inv?.average_unit_cost || prod.purchase_price || 0);
      const qtyAfter = roundQuantity(qtyBefore - it.quantity);

      if (prod.track_inventory !== false) {
        if (!inv) {
          inv = {
            id: uuid(),
            tenant_id: tenantId,
            branch_id: branchId,
            product_id: prod.id,
            quantity_on_hand: qtyAfter,
            average_unit_cost: unitCost,
            currency_code: currency,
            last_movement_at: ts,
            created_at: ts,
            updated_at: ts,
          };
          balances.push(inv);
        } else {
          inv.quantity_on_hand = qtyAfter;
          inv.last_movement_at = ts;
        }

        ensureTable(db, 'stock_movements').push({
          id: uuid(),
          tenant_id: tenantId,
          branch_id: branchId,
          product_id: prod.id,
          movement_type: 'sale_deduction',
          quantity_delta: -it.quantity,
          quantity_before: qtyBefore,
          quantity_after: qtyAfter,
          unit_cost: unitCost,
          currency_code: currency,
          reference_type: 'sale',
          reference_id: saleId,
          reason: `POS Sale ${invoiceNum}`,
          created_by: userId,
          created_at: ts,
        });

        if (settings.low_stock_notifications && qtyAfter <= Number(prod.minimum_stock_level || 0)) {
          ensureTable(db, 'notifications').push({
            id: uuid(),
            tenant_id: tenantId,
            branch_id: branchId,
            category: 'low_stock',
            severity: 'warning',
            title_en: `Low Stock Alert: ${prod.name}`,
            title_so: `Digniin Alaab Yaraan: ${prod.name}`,
            message_en: `${prod.name} has ${qtyAfter} remaining.`,
            message_so: `${prod.name} waxaa ku haray ${qtyAfter}.`,
            action_url: '/app/inventory',
            is_read: false,
            created_at: ts,
          });
        }
      }

      cogs = roundMoney(cogs + roundMoney(it.quantity * unitCost));
      ensureTable(db, 'sale_items').push({
        id: uuid(),
        tenant_id: tenantId,
        sale_id: saleId,
        product_id: prod.id,
        product_name_snapshot: prod.name,
        sku_snapshot: prod.sku,
        quantity: it.quantity,
        returned_quantity: 0,
        unit_cost: unitCost,
        unit_price: it.unit_price,
        line_discount: roundMoney(it.line_discount || 0),
        line_tax: 0,
        line_total: roundMoney(it.quantity * it.unit_price - (it.line_discount || 0)),
        currency_code: currency,
        created_at: ts,
      });
    }

    sales.push({
      id: saleId,
      tenant_id: tenantId,
      branch_id: branchId,
      customer_id: customerId,
      cashier_id: userId,
      invoice_number: invoiceNum,
      status,
      currency_code: currency,
      subtotal,
      discount_amount: discountAmount,
      discount_percent: discountPct,
      tax_amount: taxAmount,
      total_amount: total,
      cost_of_goods_sold: cogs,
      amount_paid: paid,
      balance_due: balanceDue,
      refunded_amount: 0,
      due_date: args.p_due_date || null,
      notes: args.p_notes || null,
      idempotency_key: idemKey,
      sold_at: ts,
      created_at: ts,
      updated_at: ts,
    });

    ensureTable(db, 'invoices').push({
      id: uuid(),
      tenant_id: tenantId,
      branch_id: branchId,
      sale_id: saleId,
      customer_id: customerId,
      invoice_number: invoiceNum,
      currency_code: currency,
      total_amount: total,
      paid_amount: paid,
      balance_due: balanceDue,
      due_date: args.p_due_date || null,
      issued_at: ts,
      created_at: ts,
    });

    for (const p of payments) {
      if (Number(p.amount) > 0) {
        ensureTable(db, 'payments').push({
          id: uuid(),
          tenant_id: tenantId,
          branch_id: branchId,
          direction: 'inbound',
          payment_method: p.payment_method,
          transaction_reference: p.transaction_reference || null,
          payer_phone: p.payer_phone || null,
          status: p.payment_method === 'cash' ? 'reconciled' : 'recorded',
          currency_code: currency,
          amount: roundMoney(Number(p.amount)),
          sale_id: saleId,
          customer_id: customerId,
          recorded_by: userId,
          paid_at: ts,
          created_at: ts,
        });
      }
    }

    if (customerId) {
      const cust = ensureTable(db, 'customers').find((c) => c.id === customerId && c.tenant_id === tenantId);
      if (cust) {
        cust.total_purchases = roundMoney(Number(cust.total_purchases || 0) + total);
        cust.total_paid = roundMoney(Number(cust.total_paid || 0) + paid);
        cust.outstanding_balance = roundMoney(Number(cust.outstanding_balance || 0) + balanceDue);
        if (balanceDue > 0 && !cust.oldest_due_date) {
          cust.oldest_due_date = args.p_due_date || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
        }
        if (balanceDue > 0) {
          ensureTable(db, 'customer_ledger_entries').push({
            id: uuid(),
            tenant_id: tenantId,
            branch_id: branchId,
            customer_id: customerId,
            entry_type: 'credit_sale',
            debit_amount: balanceDue,
            credit_amount: 0,
            balance_after: cust.outstanding_balance,
            currency_code: currency,
            sale_id: saleId,
            due_date: args.p_due_date || null,
            notes: `Credit balance from Invoice ${invoiceNum}`,
            created_by: userId,
            created_at: ts,
          });
        }
      }
    }

    ensureTable(db, 'audit_logs').push({
      id: uuid(),
      tenant_id: tenantId,
      branch_id: branchId,
      actor_user_id: userId,
      is_platform_support_access: false,
      action: 'sale.completed',
      entity_type: 'sales',
      entity_id: saleId,
      metadata: { invoice_number: invoiceNum, total_amount: total },
      created_at: ts,
    });

    saveDb(db);
    return {
      data: {
        sale_id: saleId,
        invoice_number: invoiceNum,
        total_amount: total,
        amount_paid: paid,
        balance_due: balanceDue,
        status,
        idempotent_replay: false,
      },
      error: null,
    };
  }

  if (fnName === 'receive_purchase_order') {
    const tenantId = String(args.p_tenant_id);
    const poId = String(args.p_purchase_order_id);
    const items = (args.p_items as Array<{ purchase_order_item_id: string; received_quantity: number }>) || [];
    const idemKey = String(args.p_idempotency_key || uuid());

    const receipts = ensureTable(db, 'goods_receipts');
    const existing = receipts.find((r) => r.tenant_id === tenantId && r.idempotency_key === idemKey);
    if (existing) {
      return {
        data: { goods_receipt_id: existing.id, receipt_number: existing.receipt_number, idempotent_replay: true },
        error: null,
      };
    }

    const po = ensureTable(db, 'purchase_orders').find((p) => p.id === poId && p.tenant_id === tenantId);
    if (!po) return { data: null, error: { message: 'Purchase order not found.' } };

    const receiptId = uuid();
    const receiptNum = `GRN-${po.po_number}-${Date.now().toString().slice(-4)}`;
    receipts.push({
      id: receiptId,
      tenant_id: tenantId,
      branch_id: po.branch_id,
      purchase_order_id: po.id,
      supplier_id: po.supplier_id,
      receipt_number: receiptNum,
      idempotency_key: idemKey,
      received_by: userId,
      received_at: ts,
      created_at: ts,
    });

    let receiptValue = 0;
    const poItems = ensureTable(db, 'purchase_order_items').filter((i) => i.purchase_order_id === po.id);
    const balances = ensureTable(db, 'inventory_balances');

    for (const recv of items) {
      const poItem = poItems.find((i) => i.id === recv.purchase_order_item_id);
      if (!poItem || recv.received_quantity <= 0) continue;
      poItem.received_quantity = roundQuantity(Number(poItem.received_quantity || 0) + recv.received_quantity);

      let inv = balances.find((b) => b.tenant_id === tenantId && b.branch_id === po.branch_id && b.product_id === poItem.product_id);
      const qtyBefore = Number(inv?.quantity_on_hand || 0);
      const qtyAfter = roundQuantity(qtyBefore + recv.received_quantity);
      const newAvg = calculateWeightedAverageCost({
        existingQuantity: qtyBefore,
        existingUnitCost: Number(inv?.average_unit_cost || poItem.unit_cost || 0),
        receivedQuantity: recv.received_quantity,
        receivedUnitCost: Number(poItem.unit_cost || 0),
      });

      if (!inv) {
        balances.push({
          id: uuid(),
          tenant_id: tenantId,
          branch_id: po.branch_id,
          product_id: poItem.product_id,
          quantity_on_hand: qtyAfter,
          average_unit_cost: newAvg,
          currency_code: po.currency_code || 'USD',
          last_movement_at: ts,
          created_at: ts,
          updated_at: ts,
        });
      } else {
        inv.quantity_on_hand = qtyAfter;
        inv.average_unit_cost = newAvg;
        inv.last_movement_at = ts;
      }

      ensureTable(db, 'stock_movements').push({
        id: uuid(),
        tenant_id: tenantId,
        branch_id: po.branch_id,
        product_id: poItem.product_id,
        movement_type: 'purchase_receipt',
        quantity_delta: recv.received_quantity,
        quantity_before: qtyBefore,
        quantity_after: qtyAfter,
        unit_cost: Number(poItem.unit_cost || 0),
        currency_code: po.currency_code || 'USD',
        reference_type: 'goods_receipt',
        reference_id: receiptId,
        reason: `Goods receipt ${receiptNum} for ${po.po_number}`,
        created_by: userId,
        created_at: ts,
      });

      receiptValue = roundMoney(receiptValue + roundMoney(recv.received_quantity * Number(poItem.unit_cost || 0)));
    }

    const allReceived = poItems.every((i) => Number(i.received_quantity || 0) >= Number(i.ordered_quantity || 0));
    po.status = allReceived ? 'received' : 'partially_received';

    const sup = ensureTable(db, 'suppliers').find((s) => s.id === po.supplier_id && s.tenant_id === tenantId);
    if (sup && receiptValue > 0) {
      sup.total_purchased = roundMoney(Number(sup.total_purchased || 0) + receiptValue);
      sup.outstanding_balance = roundMoney(Number(sup.outstanding_balance || 0) + receiptValue);
      ensureTable(db, 'supplier_ledger_entries').push({
        id: uuid(),
        tenant_id: tenantId,
        branch_id: po.branch_id,
        supplier_id: sup.id,
        entry_type: 'purchase_invoice',
        debit_amount: receiptValue,
        credit_amount: 0,
        balance_after: sup.outstanding_balance,
        currency_code: po.currency_code || 'USD',
        purchase_order_id: po.id,
        notes: `Goods received under ${receiptNum}`,
        created_by: userId,
        created_at: ts,
      });
    }

    saveDb(db);
    return { data: { goods_receipt_id: receiptId, receipt_number: receiptNum, receipt_value: receiptValue }, error: null };
  }

  if (fnName === 'record_customer_payment') {
    const tenantId = String(args.p_tenant_id);
    const branchId = String(args.p_branch_id);
    const customerId = String(args.p_customer_id);
    const amount = roundMoney(Number(args.p_amount || 0));
    const method = String(args.p_payment_method || 'cash');

    const cust = ensureTable(db, 'customers').find((c) => c.id === customerId && c.tenant_id === tenantId);
    if (!cust || amount <= 0) return { data: null, error: { message: 'Valid customer and positive amount required.' } };

    const payId = uuid();
    const newBal = Math.max(0, roundMoney(Number(cust.outstanding_balance || 0) - amount));
    cust.total_paid = roundMoney(Number(cust.total_paid || 0) + amount);
    cust.outstanding_balance = newBal;
    if (newBal === 0) cust.oldest_due_date = null;

    ensureTable(db, 'payments').push({
      id: payId,
      tenant_id: tenantId,
      branch_id: branchId,
      direction: 'inbound',
      payment_method: method,
      transaction_reference: args.p_transaction_reference || null,
      status: method === 'cash' ? 'reconciled' : 'recorded',
      currency_code: cust.currency_code || 'USD',
      amount,
      customer_id: customerId,
      notes: args.p_notes || 'Customer debt collection',
      recorded_by: userId,
      paid_at: ts,
      created_at: ts,
    });

    ensureTable(db, 'customer_ledger_entries').push({
      id: uuid(),
      tenant_id: tenantId,
      branch_id: branchId,
      customer_id: customerId,
      entry_type: 'payment_received',
      debit_amount: 0,
      credit_amount: amount,
      balance_after: newBal,
      currency_code: cust.currency_code || 'USD',
      payment_id: payId,
      notes: args.p_notes || 'Customer debt collection',
      created_by: userId,
      created_at: ts,
    });

    saveDb(db);
    return { data: { payment_id: payId, new_balance: newBal }, error: null };
  }

  if (fnName === 'process_sale_return') {
    const tenantId = String(args.p_tenant_id);
    const saleId = String(args.p_sale_id);
    const items = (args.p_items as Array<{ sale_item_id: string; quantity: number }>) || [];
    const reason = String(args.p_reason || '').trim();
    const restock = args.p_restock_items !== false;
    const refundMethod = String(args.p_refund_method || 'cash');

    const sale = ensureTable(db, 'sales').find((s) => s.id === saleId && s.tenant_id === tenantId);
    if (!sale) return { data: null, error: { message: 'Original sale not found.' } };

    const returnId = uuid();
    const returnNum = `RET-${sale.invoice_number}-${Date.now().toString().slice(-4)}`;
    const saleItems = ensureTable(db, 'sale_items').filter((i) => i.sale_id === saleId);
    const balances = ensureTable(db, 'inventory_balances');
    let totalReturn = 0;

    for (const ri of items) {
      const si = saleItems.find((x) => x.id === ri.sale_item_id);
      if (!si || ri.quantity <= 0) continue;
      si.returned_quantity = roundQuantity(Number(si.returned_quantity || 0) + ri.quantity);
      const lineRefund = roundMoney((Number(si.line_total) / Number(si.quantity)) * ri.quantity);
      totalReturn = roundMoney(totalReturn + lineRefund);

      if (restock) {
        const inv = balances.find((b) => b.tenant_id === tenantId && b.branch_id === sale.branch_id && b.product_id === si.product_id);
        const before = Number(inv?.quantity_on_hand || 0);
        const after = roundQuantity(before + ri.quantity);
        if (inv) inv.quantity_on_hand = after;

        ensureTable(db, 'stock_movements').push({
          id: uuid(),
          tenant_id: tenantId,
          branch_id: sale.branch_id,
          product_id: si.product_id,
          movement_type: 'sale_return',
          quantity_delta: ri.quantity,
          quantity_before: before,
          quantity_after: after,
          unit_cost: Number(si.unit_cost || 0),
          currency_code: sale.currency_code || 'USD',
          reference_type: 'return',
          reference_id: returnId,
          reason: `Return ${returnNum}: ${reason}`,
          created_by: userId,
          created_at: ts,
        });
      }
    }

    const creditReduction = Math.min(Number(sale.balance_due || 0), totalReturn);
    const cashRefund = Math.max(0, roundMoney(totalReturn - creditReduction));
    sale.refunded_amount = roundMoney(Number(sale.refunded_amount || 0) + totalReturn);
    sale.balance_due = Math.max(0, roundMoney(Number(sale.balance_due || 0) - creditReduction));
    const allRet = saleItems.every((i) => Number(i.returned_quantity || 0) >= Number(i.quantity));
    sale.status = allRet ? 'returned' : 'partially_returned';

    if (cashRefund > 0) {
      ensureTable(db, 'payments').push({
        id: uuid(),
        tenant_id: tenantId,
        branch_id: sale.branch_id,
        direction: 'outbound',
        payment_method: refundMethod,
        status: 'refunded',
        currency_code: sale.currency_code || 'USD',
        amount: cashRefund,
        sale_id: sale.id,
        customer_id: sale.customer_id,
        notes: `Refund for return ${returnNum}`,
        recorded_by: userId,
        paid_at: ts,
        created_at: ts,
      });
    }

    saveDb(db);
    return {
      data: { return_id: returnId, return_number: returnNum, total_return_amount: totalReturn, cash_refund: cashRefund },
      error: null,
    };
  }

  if (fnName === 'record_landed_cost_purchase') {
    const tenantId = String(args.p_tenant_id);
    const branchId = String(args.p_branch_id);
    const supplierId = args.p_supplier_id ? String(args.p_supplier_id) : null;
    const purchaseDate = String(args.p_purchase_date || ts.slice(0, 10));
    const currency = String(args.p_currency || 'USD').toUpperCase();
    const allocationMethod = String(args.p_allocation_method || 'per_carton');
    const idemKey = String(args.p_idempotency_key || uuid());
    const items = (args.p_items as Array<Record<string, unknown>>) || [];

    const batches = ensureTable(db, 'product_cost_batches');
    const existing = batches.find((b) => b.tenant_id === tenantId && b.idempotency_key === idemKey);
    if (existing) {
      return {
        data: { batch_reference: existing.batch_reference, total_landed_cost: existing.total_landed_cost, idempotent_replay: true },
        error: null,
      };
    }

    const batchRef = String(args.p_reference_number || '').trim() || `LCP-${Date.now().toString().slice(-6)}`;
    let poId: string | null = null;
    if (supplierId) {
      poId = uuid();
      ensureTable(db, 'purchase_orders').push({
        id: poId,
        tenant_id: tenantId,
        branch_id: branchId,
        supplier_id: supplierId,
        po_number: batchRef,
        supplier_invoice_number: args.p_reference_number || null,
        status: 'received',
        currency_code: currency,
        subtotal: 0,
        total_amount: 0,
        amount_paid: 0,
        balance_due: 0,
        notes: args.p_notes || null,
        created_by: userId,
        created_at: ts,
        updated_at: ts,
      });
    }

    let grandTotal = 0;
    const products = ensureTable(db, 'products');
    const balances = ensureTable(db, 'inventory_balances');

    items.forEach((it, idx) => {
      const prod = products.find((p) => p.id === it.product_id && p.tenant_id === tenantId);
      if (!prod) return;

      const landed = calculateLandedCost({
        cartonsPurchased: Number(it.cartons_purchased || 1),
        purchasePricePerCarton: Number(it.purchase_price_per_carton || 0),
        loadingFeePerCarton: Number(it.loading_fee_per_carton || 0),
        transportationCost: Number(it.transportation_cost || 0),
        shippingCost: Number(it.shipping_cost || 0),
        customsCost: Number(it.customs_cost || 0),
        warehouseHandlingCost: Number(it.warehouse_handling_cost || 0),
        otherAdditionalCost: Number(it.other_additional_cost || 0),
        dozensPerCarton: Number(it.dozens_per_carton || prod.dozens_per_carton || 1),
        piecesPerDozen: Number(it.pieces_per_dozen || prod.pieces_per_dozen || 12),
      });

      const batchId = uuid();
      batches.push({
        id: batchId,
        tenant_id: tenantId,
        branch_id: branchId,
        product_id: prod.id,
        supplier_id: supplierId,
        purchase_order_id: poId,
        batch_reference: batchRef,
        purchase_date: purchaseDate,
        currency_code: currency,
        purchase_package_unit: String(it.purchase_package_unit || prod.purchase_package_unit || 'carton'),
        selling_package_unit: String(it.selling_package_unit || prod.selling_package_unit || 'dozen'),
        cartons_purchased: landed.cartonsPurchased,
        dozens_per_carton: landed.dozensPerCarton,
        pieces_per_dozen: landed.piecesPerDozen,
        total_selling_units: landed.totalDozens,
        remaining_selling_units: landed.totalDozens,
        purchase_price_per_carton: Number(it.purchase_price_per_carton || 0),
        loading_fee_per_carton: Number(it.loading_fee_per_carton || 0),
        transportation_cost: Number(it.transportation_cost || 0),
        shipping_cost: Number(it.shipping_cost || 0),
        customs_cost: Number(it.customs_cost || 0),
        warehouse_handling_cost: Number(it.warehouse_handling_cost || 0),
        other_additional_cost: Number(it.other_additional_cost || 0),
        allocation_method: allocationMethod,
        total_purchase_cost: landed.totalPurchaseCost,
        total_additional_cost: landed.totalAdditionalCosts,
        total_landed_cost: landed.totalLandedCost,
        cost_per_carton: landed.costPerCarton,
        cost_per_dozen: landed.costPerDozen,
        cost_per_piece: landed.costPerPiece,
        selling_price_snapshot: Number(it.selling_price || prod.selling_price || 0),
        minimum_selling_price_snapshot: Number(it.minimum_selling_price || prod.minimum_selling_price || 0),
        notes: args.p_notes || null,
        idempotency_key: idx === 0 ? idemKey : `${idemKey}-${idx}`,
        created_by: userId,
        created_at: ts,
      });

      if (poId) {
        ensureTable(db, 'purchase_order_items').push({
          id: uuid(),
          tenant_id: tenantId,
          purchase_order_id: poId,
          product_id: prod.id,
          ordered_quantity: landed.totalDozens,
          received_quantity: landed.totalDozens,
          unit_cost: round2(landed.costPerDozen),
          line_total: landed.totalLandedCost,
          currency_code: currency,
          created_at: ts,
        });
      }

      let inv = balances.find((b) => b.tenant_id === tenantId && b.branch_id === branchId && b.product_id === prod.id);
      const qtyBefore = Number(inv?.quantity_on_hand || 0);
      const qtyAfter = roundQuantity(qtyBefore + landed.totalDozens);
      const newAvg = calculateWeightedAverageCost({
        existingQuantity: qtyBefore,
        existingUnitCost: Number(inv?.average_unit_cost || 0),
        receivedQuantity: landed.totalDozens,
        receivedUnitCost: landed.costPerDozen,
      });

      if (!inv) {
        balances.push({
          id: uuid(),
          tenant_id: tenantId,
          branch_id: branchId,
          product_id: prod.id,
          quantity_on_hand: qtyAfter,
          average_unit_cost: newAvg,
          currency_code: currency,
          last_movement_at: ts,
          created_at: ts,
          updated_at: ts,
        });
      } else {
        inv.quantity_on_hand = qtyAfter;
        inv.average_unit_cost = newAvg;
        inv.last_movement_at = ts;
      }

      ensureTable(db, 'stock_movements').push({
        id: uuid(),
        tenant_id: tenantId,
        branch_id: branchId,
        product_id: prod.id,
        movement_type: 'purchase_receipt',
        quantity_delta: landed.totalDozens,
        quantity_before: qtyBefore,
        quantity_after: qtyAfter,
        unit_cost: round2(landed.costPerDozen),
        currency_code: currency,
        reference_type: 'cost_batch',
        reference_id: batchId,
        reason: `Landed Cost Purchase ${batchRef}`,
        created_by: userId,
        created_at: ts,
      });

      prod.purchase_price = round2(landed.costPerDozen);
      prod.dozens_per_carton = landed.dozensPerCarton;
      prod.pieces_per_dozen = landed.piecesPerDozen;
      prod.latest_landed_cost_per_carton = landed.costPerCarton;
      prod.latest_landed_cost_per_dozen = landed.costPerDozen;
      prod.latest_landed_cost_per_piece = landed.costPerPiece;
      if (Number(it.selling_price) > 0) {
        prod.selling_price = Number(it.selling_price);
        prod.standard_selling_price = Number(it.selling_price);
      }
      if (Number(it.recommended_selling_price) > 0) {
        prod.recommended_selling_price = Number(it.recommended_selling_price);
      }
      if (it.minimum_selling_price !== undefined) {
        prod.minimum_selling_price = Number(it.minimum_selling_price);
      }
      if (it.last_selling_price !== undefined) {
        prod.last_selling_price = Number(it.last_selling_price);
      }

      grandTotal = round2(grandTotal + landed.totalLandedCost);
    });

    if (poId && supplierId) {
      const po = ensureTable(db, 'purchase_orders').find((p) => p.id === poId);
      if (po) {
        po.subtotal = grandTotal;
        po.total_amount = grandTotal;
        po.balance_due = grandTotal;
      }
      const sup = ensureTable(db, 'suppliers').find((s) => s.id === supplierId && s.tenant_id === tenantId);
      if (sup) {
        sup.total_purchased = round2(Number(sup.total_purchased || 0) + grandTotal);
        sup.outstanding_balance = round2(Number(sup.outstanding_balance || 0) + grandTotal);
        ensureTable(db, 'supplier_ledger_entries').push({
          id: uuid(),
          tenant_id: tenantId,
          branch_id: branchId,
          supplier_id: supplierId,
          entry_type: 'purchase_invoice',
          debit_amount: grandTotal,
          credit_amount: 0,
          balance_after: sup.outstanding_balance,
          currency_code: currency,
          purchase_order_id: poId,
          notes: `Landed cost purchase ${batchRef}`,
          created_by: userId,
          created_at: ts,
        });
      }
    }

    ensureTable(db, 'audit_logs').push({
      id: uuid(),
      tenant_id: tenantId,
      branch_id: branchId,
      actor_user_id: userId,
      is_platform_support_access: false,
      action: 'purchase.landed_cost_recorded',
      entity_type: 'product_cost_batches',
      entity_id: batchRef,
      metadata: { total_landed_cost: grandTotal },
      created_at: ts,
    });

    saveDb(db);
    return {
      data: { purchase_order_id: poId, batch_reference: batchRef, total_landed_cost: grandTotal, idempotent_replay: false },
      error: null,
    };
  }

  return { data: null, error: { message: `Unknown RPC function: ${fnName}` } };
}

/**
 * Drop-in local sandbox replacement for Supabase Server Client when running locally without .env.local.
 */
export function createLocalSandboxClient() {
  return {
    auth: {
      async getUser() {
        const uid = getCurrentSandboxUserId();
        if (!uid) return { data: { user: null }, error: null };
        const db = loadDb();
        const found = db.auth_users.find((u) => u.id === uid);
        if (!found) return { data: { user: null }, error: null };
        return {
          data: {
            user: {
              id: found.id,
              email: found.email,
              user_metadata: found.user_metadata,
            },
          },
          error: null,
        };
      },

      async signUp(params: {
        email: string;
        password: string;
        options?: { data?: Record<string, unknown> };
      }) {
        const db = loadDb();
        const emailLower = params.email.trim().toLowerCase();
        if (db.auth_users.some((u) => u.email.toLowerCase() === emailLower)) {
          return { data: { user: null, session: null }, error: { message: 'An account with this email already exists in the local test sandbox. Please sign in.' } };
        }

        const isFirstUser = db.auth_users.length === 0;
        const userId = uuid();
        const ts = nowIso();
        const meta = params.options?.data || {};

        const newUser: SandboxAuthUser = {
          id: userId,
          email: emailLower,
          password_hash: hashPassword(params.password),
          user_metadata: meta,
          created_at: ts,
        };
        db.auth_users.push(newUser);

        ensureTable(db, 'profiles').push({
          id: userId,
          full_name: String(meta.full_name || ''),
          email: emailLower,
          phone: meta.phone ? String(meta.phone) : null,
          preferred_language: meta.preferred_language === 'en' ? 'en' : 'so',
          // First registered local test user gets platform_owner so they can test BOTH Business App & J-Som Tech Super Admin
          platform_role: isFirstUser ? 'platform_owner' : 'user',
          default_tenant_id: null,
          is_active: true,
          created_at: ts,
          updated_at: ts,
        });

        saveDb(db);

        try {
          cookies().set(SANDBOX_COOKIE_NAME, userId, {
            path: '/',
            httpOnly: true,
            sameSite: 'lax',
            maxAge: 60 * 60 * 24 * 30,
          });
        } catch {
          // ignore if read-only context
        }

        const userObj = { id: userId, email: emailLower, user_metadata: meta };
        return {
          data: { user: userObj, session: { user: userObj } },
          error: null,
        };
      },

      async signInWithPassword(params: { email: string; password: string }) {
        const db = loadDb();
        const emailLower = params.email.trim().toLowerCase();
        const found = db.auth_users.find((u) => u.email.toLowerCase() === emailLower);
        if (!found || found.password_hash !== hashPassword(params.password)) {
          return { data: { user: null, session: null }, error: { message: 'Invalid email or password.' } };
        }

        try {
          cookies().set(SANDBOX_COOKIE_NAME, found.id, {
            path: '/',
            httpOnly: true,
            sameSite: 'lax',
            maxAge: 60 * 60 * 24 * 30,
          });
        } catch {
          // ignore
        }

        const userObj = { id: found.id, email: found.email, user_metadata: found.user_metadata };
        return { data: { user: userObj, session: { user: userObj } }, error: null };
      },

      async signOut() {
        try {
          cookies().set(SANDBOX_COOKIE_NAME, '', { path: '/', maxAge: 0 });
        } catch {
          // ignore
        }
        return { error: null };
      },

      async resetPasswordForEmail(_email: string) {
        return { data: {}, error: null };
      },

      async updateUser(params: { password?: string }) {
        const uid = getCurrentSandboxUserId();
        if (!uid) return { data: { user: null }, error: { message: 'Not signed in.' } };
        const db = loadDb();
        const found = db.auth_users.find((u) => u.id === uid);
        if (found && params.password) {
          found.password_hash = hashPassword(params.password);
          saveDb(db);
        }
        return { data: { user: found || null }, error: null };
      },

      async signInWithOAuth() {
        return { data: { url: null }, error: { message: 'OAuth requires real Supabase configuration.' } };
      },

      async exchangeCodeForSession() {
        return { data: {}, error: null };
      },
    },

    from(table: string) {
      return new SandboxQueryBuilder(table);
    },

    async rpc(fnName: string, args?: Record<string, unknown>) {
      return executeSandboxRpc(fnName, args);
    },

    storage: {
      from(_bucket: string) {
        return {
          async upload(_path: string) {
            return { data: { path: _path }, error: null };
          },
          async createSignedUrl(storagePath: string) {
            return { data: { signedUrl: `/sandbox-file/${encodeURIComponent(storagePath)}` }, error: null };
          },
        };
      },
    },
  };
}
