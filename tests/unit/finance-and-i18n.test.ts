import { describe, it, expect } from 'vitest';
import {
  roundMoney,
  calculateSaleTotals,
  calculateProfitAndLossEstimate,
  calculateWeightedAverageCost,
} from '@/lib/finance/calculations';
import { serializeToCsv } from '@/lib/utils/csv';
import { resolveDateRange } from '@/lib/utils/dates';
import { en } from '@/i18n/en';
import { so } from '@/i18n/so';

describe('Exact Financial & Inventory Calculations Engine', () => {
  it('eliminates IEEE-754 floating-point drift in money rounding', () => {
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
    expect(roundMoney(19.99 * 3)).toBe(59.97);
    expect(roundMoney(100.555)).toBe(100.56);
  });

  it('calculates completed POS cash sale totals and change due accurately', () => {
    const res = calculateSaleTotals({
      lines: [
        { productId: 'p1', quantity: 2, unitPrice: 12.5, unitCost: 8.0 },
        { productId: 'p2', quantity: 3, unitPrice: 5.0, unitCost: 3.0, lineDiscount: 1.0 },
      ],
      invoiceDiscountAmount: 4.0,
      taxEnabled: true,
      defaultTaxRatePercent: 5,
      paymentsTotal: 50,
    });

    // Line 1: 25.00, Line 2: 15.00 - 1.00 = 14.00 -> Subtotal = 39.00
    expect(res.subtotal).toBe(39.0);
    // Taxable = 39 - 4 = 35.00; 5% tax = 1.75 -> Total = 36.75
    expect(res.taxAmount).toBe(1.75);
    expect(res.totalAmount).toBe(36.75);
    expect(res.costOfGoodsSold).toBe(25.0); // (2*8) + (3*3)
    expect(res.amountPaid).toBe(36.75);
    expect(res.changeDue).toBe(13.25);
    expect(res.balanceDue).toBe(0);
    expect(res.status).toBe('completed');
  });

  it('distinguishes partial payments and full credit sales cleanly', () => {
    const partial = calculateSaleTotals({
      lines: [{ productId: 'p1', quantity: 1, unitPrice: 100, unitCost: 70 }],
      paymentsTotal: 40,
    });
    expect(partial.status).toBe('partially_paid');
    expect(partial.balanceDue).toBe(60);

    const credit = calculateSaleTotals({
      lines: [{ productId: 'p1', quantity: 1, unitPrice: 100, unitCost: 70 }],
      paymentsTotal: 0,
    });
    expect(credit.status).toBe('credit');
    expect(credit.balanceDue).toBe(100);
  });

  it('computes Gross Profit Estimate and Net Profit Estimate per PRD Section 17', () => {
    const pnl = calculateProfitAndLossEstimate({
      grossSalesTotal: 5000,
      refundedTotal: 200,
      costOfGoodsSoldTotal: 3000,
      approvedOperatingExpensesTotal: 650,
    });

    expect(pnl.netSales).toBe(4800);
    expect(pnl.grossProfitEstimate).toBe(1800);
    expect(pnl.netProfitEstimate).toBe(1150);
    expect(pnl.grossMarginPercent).toBe(37.5);
  });

  it('computes weighted average inventory cost on goods receipt', () => {
    const avg = calculateWeightedAverageCost({
      existingQuantity: 10,
      existingUnitCost: 10,
      receivedQuantity: 10,
      receivedUnitCost: 14,
    });
    expect(avg).toBe(12);
  });
});

describe('CSV Export Formula Injection Security & Date Ranges', () => {
  it('neutralizes spreadsheet formula payloads (=, +, -, @)', () => {
    const csv = serializeToCsv(
      [
        { key: 'customer', label: 'Customer' },
        { key: 'balance', label: 'Balance' },
      ],
      [{ customer: '=CMD|\' /C calc\'!A0', balance: 45.5 }]
    );

    expect(csv).toContain("'=CMD|");
    expect(csv).toContain('45.5');
  });

  it('resolves date presets deterministically', () => {
    const fixedNow = new Date('2026-12-28T12:00:00Z');
    const r = resolveDateRange('today', null, null, fixedNow);
    expect(r.fromDate).toBe(r.toDate);
  });
});

describe('Somali (so) and English (en) Localization Parity', () => {
  it('ensures every top-level and nested key in English exists in Somali with non-empty text', () => {
    const checkParity = (objA: Record<string, unknown>, objB: Record<string, unknown>, path = '') => {
      for (const key of Object.keys(objA)) {
        const currentPath = path ? `${path}.${key}` : key;
        expect(objB).toHaveProperty(key);
        const valA = objA[key];
        const valB = objB[key];
        if (typeof valA === 'object' && valA !== null) {
          checkParity(
            valA as Record<string, unknown>,
            valB as Record<string, unknown>,
            currentPath
          );
        } else {
          expect(typeof valB).toBe('string');
          expect(String(valB).trim().length).toBeGreaterThan(0);
        }
      }
    };

    checkParity(en as unknown as Record<string, unknown>, so as unknown as Record<string, unknown>);
  });
});
