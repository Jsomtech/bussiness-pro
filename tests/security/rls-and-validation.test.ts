import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  RegisterSchema,
  ProductSchema,
  PosCheckoutSchema,
  validateSafeUpload,
} from '@/lib/validations/schemas';

const ROOT = path.resolve(__dirname, '../..');

function collectFiles(dir: string, extFilter: RegExp): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, extFilter));
    } else if (extFilter.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe('Database Multi-Tenant RLS & Ledger Immutability Audit', () => {
  const migrationsDir = path.join(ROOT, 'supabase/migrations');
  const allSql = collectFiles(migrationsDir, /\.sql$/)
    .sort()
    .map((f) => fs.readFileSync(f, 'utf8'))
    .join('\n');
  const rlsSql = fs.readFileSync(
    path.join(migrationsDir, '0008_rls_policies_and_storage.sql'),
    'utf8'
  );
  const rpcSql = fs.readFileSync(
    path.join(migrationsDir, '0007_atomic_rpc_functions.sql'),
    'utf8'
  );

  it('enables Row Level Security on every single created table in public', () => {
    const tableMatches = Array.from(allSql.matchAll(/CREATE TABLE public\.([a-z0-9_]+)/gi));
    expect(tableMatches.length).toBeGreaterThanOrEqual(40);

    for (const match of tableMatches) {
      const tableName = match[1];
      const expectedStmt = `ALTER TABLE public.${tableName} ENABLE ROW LEVEL SECURITY;`;
      expect(allSql).toContain(expectedStmt);
    }
  });

  it('protects historical ledgers and audit logs with BEFORE UPDATE OR DELETE immutability triggers', () => {
    expect(allSql).toContain('trg_stock_movements_immutable');
    expect(allSql).toContain('trg_customer_ledger_immutable');
    expect(allSql).toContain('trg_supplier_ledger_immutable');
    expect(allSql).toContain('trg_audit_logs_immutable');
  });

  it('enforces server-side RBAC permission checks inside every atomic financial/stock RPC', () => {
    expect(rpcSql).toContain("auth_user_has_permission(p_tenant_id, 'sales.create')");
    expect(rpcSql).toContain("auth_user_has_permission(p_tenant_id, 'purchases.manage')");
    expect(rpcSql).toContain("auth_user_has_permission(p_tenant_id, 'inventory.adjust')");
    expect(rpcSql).toContain("auth_user_has_permission(p_tenant_id, 'inventory.transfer')");
    expect(rpcSql).toContain("auth_user_has_permission(p_tenant_id, 'customers.manage')");
    expect(rpcSql).toContain("auth_user_has_permission(p_tenant_id, 'sales.refund')");
  });
});

describe('Frontend Secret Exposure & Client Boundary Protection', () => {
  it('never references SUPABASE_SERVICE_ROLE_KEY or createServiceRoleClient inside client components', () => {
    const srcFiles = collectFiles(path.join(ROOT, 'src'), /\.(ts|tsx)$/);
    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      const isClientComponent =
        content.trimStart().startsWith("'use client'") ||
        content.trimStart().startsWith('"use client"');

      if (isClientComponent) {
        expect(content).not.toContain('SUPABASE_SERVICE_ROLE_KEY');
        expect(content).not.toContain('createServiceRoleClient');
      }
    }
  });

  it('never accepts untrusted client tenantId in workspace server actions', () => {
    const actionFiles = collectFiles(path.join(ROOT, 'src/actions'), /\.ts$/).filter(
      (f) => !f.endsWith('saas.ts') // saas.ts contains requirePlatformAdmin() super-admin actions
    );

    for (const file of actionFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (content.includes('requireWorkspacePermission')) {
        expect(content).toContain('ctx.tenantId');
      }
    }
  });
});

describe('Input Validation, Credit Safeguards & File Upload Security', () => {
  it('rejects credit or partial-payment POS sales when no customer is selected', () => {
    const invalidCreditSale = PosCheckoutSchema.safeParse({
      branchId: '11111111-1111-4111-8111-111111111111',
      customerId: null,
      items: [
        {
          product_id: '22222222-2222-4222-8222-222222222222',
          quantity: 2,
          unit_price: 25,
          line_discount: 0,
        },
      ],
      payments: [{ payment_method: 'cash', amount: 10 }], // Partial payment: 10 < 50
      discountAmount: 0,
      taxAmount: 0,
      idempotencyKey: 'idem-123456789',
    });

    expect(invalidCreditSale.success).toBe(false);
  });

  it('rejects negative product prices and weak passwords', () => {
    expect(
      ProductSchema.safeParse({
        name: 'Sugar 50kg',
        sku: 'SUG-50',
        purchasePrice: -5,
        sellingPrice: 30,
      }).success
    ).toBe(false);

    expect(
      RegisterSchema.safeParse({
        fullName: 'Test User',
        email: 'user@example.com',
        phone: '+252615000000',
        password: 'short',
      }).success
    ).toBe(false);
  });

  it('blocks executable/HTML file uploads, oversized files, and path traversal filenames', () => {
    const htmlAttack = validateSafeUpload({
      name: 'payload.html',
      type: 'text/html',
      size: 1024,
    });
    expect(htmlAttack.valid).toBe(false);

    const oversized = validateSafeUpload({
      name: 'huge.png',
      type: 'image/png',
      size: 25 * 1024 * 1024,
      maxBytes: 5 * 1024 * 1024,
    });
    expect(oversized.valid).toBe(false);

    const traversal = validateSafeUpload({
      name: '../../../etc/receipt.png',
      type: 'image/png',
      size: 2048,
    });
    expect(traversal.valid).toBe(true);
    expect(traversal.sanitizedName).toBe('receipt.png');
  });
});
