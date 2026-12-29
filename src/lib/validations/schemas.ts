import { z } from 'zod';

export const PAYMENT_METHODS = [
  'cash',
  'evc_plus',
  'zaad',
  'sahal',
  'bank_transfer',
  'card',
  'other',
] as const;

export const PaymentMethodEnum = z.enum(PAYMENT_METHODS);

export const LoginSchema = z.object({
  email: z.string().trim().email('Valid email address is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export const RegisterSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email address is required'),
  phone: z.string().trim().min(7, 'Valid phone number is required').max(30),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Za-z]/, 'Password must include a letter')
    .regex(/[0-9]/, 'Password must include a number'),
  preferredLanguage: z.enum(['so', 'en']).default('so'),
});

export const OnboardingWorkspaceSchema = z.object({
  businessName: z.string().trim().min(2, 'Business name is required').max(120),
  businessCategory: z.string().trim().min(2).max(60),
  phone: z.string().trim().min(7, 'Business phone is required').max(30),
  email: z.string().trim().email().optional().or(z.literal('')),
  countryCode: z.string().trim().length(2).default('SO'),
  city: z.string().trim().min(2, 'City is required').max(80),
  address: z.string().trim().max(240).optional().or(z.literal('')),
  currency: z.string().trim().length(3).toUpperCase().default('USD'),
  language: z.enum(['so', 'en']).default('so'),
  firstBranchName: z.string().trim().min(2, 'First branch name is required').max(100),
  enabledPaymentMethods: z.array(PaymentMethodEnum).min(1, 'Select at least one payment method'),
  planCode: z.enum(['starter', 'growth', 'business', 'enterprise']).default('growth'),
});

export const ProductSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required').max(160),
  sku: z.string().trim().min(1, 'SKU is required').max(64),
  barcode: z.string().trim().max(64).optional().or(z.literal('')),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  categoryId: z.string().uuid().optional().or(z.literal('')),
  unitId: z.string().uuid().optional().or(z.literal('')),
  supplierId: z.string().uuid().optional().or(z.literal('')),
  purchasePrice: z.coerce.number().min(0, 'Purchase price cannot be negative').max(10_000_000),
  sellingPrice: z.coerce.number().min(0, 'Selling price cannot be negative').max(10_000_000),
  minimumStockLevel: z.coerce.number().min(0).max(1_000_000).default(5),
  initialQuantity: z.coerce.number().min(0).max(1_000_000).default(0),
  branchId: z.string().uuid().optional().or(z.literal('')),
  status: z.enum(['active', 'archived', 'draft']).default('active'),
});

export const StockMovementSchema = z.object({
  productId: z.string().uuid('Select a valid product'),
  branchId: z.string().uuid('Select a valid branch'),
  movementType: z.enum(['initial_stock', 'adjustment_in', 'adjustment_out', 'transfer_out']),
  quantity: z.coerce.number().positive('Quantity must be greater than zero').max(1_000_000),
  reason: z.string().trim().min(3, 'Reason is required for audit trail').max(300),
  destinationBranchId: z.string().uuid().optional().or(z.literal('')),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export const PosSaleItemSchema = z.object({
  product_id: z.string().uuid(),
  quantity: z.number().positive().max(100_000),
  unit_price: z.number().min(0).max(10_000_000),
  line_discount: z.number().min(0).default(0),
});

export const PosPaymentSchema = z.object({
  payment_method: PaymentMethodEnum,
  amount: z.number().min(0).max(10_000_000),
  transaction_reference: z.string().trim().max(120).optional(),
  payer_phone: z.string().trim().max(30).optional(),
});

export const PosCheckoutSchema = z
  .object({
    branchId: z.string().uuid(),
    customerId: z.string().uuid().nullable().optional(),
    items: z.array(PosSaleItemSchema).min(1, 'Cart cannot be empty'),
    payments: z.array(PosPaymentSchema).default([]),
    discountAmount: z.number().min(0).default(0),
    taxAmount: z.number().min(0).default(0),
    dueDate: z.string().optional().nullable(),
    notes: z.string().trim().max(400).optional().nullable(),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .superRefine((data, ctx) => {
    const subtotal = data.items.reduce(
      (acc, item) => acc + item.quantity * item.unit_price - (item.line_discount || 0),
      0
    );
    const total = Math.max(0, subtotal - data.discountAmount + data.taxAmount);
    const paid = data.payments.reduce((acc, p) => acc + (p.amount || 0), 0);
    if (paid + 0.005 < total && !data.customerId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['customerId'],
        message: 'A registered customer must be selected for credit or partial-payment sales.',
      });
    }
  });

export const SaleReturnSchema = z.object({
  saleId: z.string().uuid(),
  reason: z.string().trim().min(3, 'Return reason is required').max(300),
  restockItems: z.boolean().default(true),
  refundMethod: PaymentMethodEnum.default('cash'),
  refundReference: z.string().trim().max(120).optional(),
  items: z
    .array(
      z.object({
        sale_item_id: z.string().uuid(),
        quantity: z.number().positive(),
      })
    )
    .min(1, 'Select at least one item to return'),
});

export const CustomerSchema = z.object({
  fullName: z.string().trim().min(2, 'Customer full name is required').max(140),
  phone: z.string().trim().min(7, 'Phone number is required').max(30),
  email: z.string().trim().email().optional().or(z.literal('')),
  address: z.string().trim().max(240).optional().or(z.literal('')),
  city: z.string().trim().max(80).optional().or(z.literal('')),
  creditLimit: z.coerce.number().min(0).max(10_000_000).default(0),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

export const CustomerPaymentCollectionSchema = z.object({
  customerId: z.string().uuid(),
  branchId: z.string().uuid(),
  amount: z.coerce.number().positive('Payment amount must be positive').max(10_000_000),
  paymentMethod: PaymentMethodEnum,
  transactionReference: z.string().trim().max(120).optional().or(z.literal('')),
  saleId: z.string().uuid().optional().or(z.literal('')),
  notes: z.string().trim().max(300).optional().or(z.literal('')),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export const SupplierSchema = z.object({
  name: z.string().trim().min(2, 'Supplier name is required').max(140),
  contactPerson: z.string().trim().max(120).optional().or(z.literal('')),
  phone: z.string().trim().min(7, 'Phone is required').max(30),
  email: z.string().trim().email().optional().or(z.literal('')),
  address: z.string().trim().max(240).optional().or(z.literal('')),
  city: z.string().trim().max(80).optional().or(z.literal('')),
  paymentTermsDays: z.coerce.number().int().min(0).max(365).default(0),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

export const PurchaseOrderSchema = z.object({
  branchId: z.string().uuid(),
  supplierId: z.string().uuid('Select a supplier'),
  supplierInvoiceNumber: z.string().trim().max(80).optional().or(z.literal('')),
  expectedDate: z.string().optional().or(z.literal('')),
  dueDate: z.string().optional().or(z.literal('')),
  notes: z.string().trim().max(400).optional().or(z.literal('')),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        orderedQuantity: z.coerce.number().positive(),
        unitCost: z.coerce.number().min(0),
      })
    )
    .min(1, 'Add at least one product to the purchase order'),
});

export const ExpenseSchema = z.object({
  branchId: z.string().uuid(),
  categoryId: z.string().uuid('Select an expense category'),
  title: z.string().trim().min(2, 'Expense title is required').max(160),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  payeeName: z.string().trim().max(140).optional().or(z.literal('')),
  paymentMethod: PaymentMethodEnum,
  transactionReference: z.string().trim().max(120).optional().or(z.literal('')),
  amount: z.coerce.number().positive('Amount must be greater than zero').max(10_000_000),
  expenseDate: z.string().min(10, 'Valid date required'),
  saveAsDraft: z.boolean().default(false),
});

export const EmployeeSchema = z.object({
  fullName: z.string().trim().min(2, 'Employee name is required').max(140),
  email: z.string().trim().email('Valid email required for invitation'),
  phone: z.string().trim().min(7, 'Phone is required').max(30),
  jobTitle: z.string().trim().min(2, 'Job title is required').max(100),
  roleCode: z.enum([
    'manager',
    'branch_manager',
    'cashier',
    'inventory_officer',
    'accountant',
    'auditor',
  ]),
  branchId: z.string().uuid('Assign a primary branch'),
  canAccessAllBranches: z.boolean().default(false),
  shiftsEnabled: z.boolean().default(true),
});

export const BranchSchema = z.object({
  name: z.string().trim().min(2, 'Branch name is required').max(120),
  code: z
    .string()
    .trim()
    .min(2)
    .max(16)
    .regex(/^[A-Za-z0-9_-]+$/, 'Branch code must be alphanumeric'),
  city: z.string().trim().min(2).max(80),
  address: z.string().trim().max(240).optional().or(z.literal('')),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
});

export const SupportTicketSchema = z.object({
  subject: z.string().trim().min(4, 'Subject is required').max(180),
  category: z.enum(['billing', 'technical', 'inventory', 'pos', 'onboarding', 'general']),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
  message: z.string().trim().min(10, 'Please describe your issue in at least 10 characters').max(2000),
});

const ALLOWED_UPLOAD_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export function validateSafeUpload(file: {
  name: string;
  type: string;
  size: number;
  maxBytes?: number;
  allowPdf?: boolean;
}): { valid: boolean; error?: string; sanitizedName?: string } {
  const maxBytes = file.maxBytes ?? 5 * 1024 * 1024;
  if (file.size <= 0 || file.size > maxBytes) {
    return {
      valid: false,
      error: `File size must be between 1 byte and ${Math.round(maxBytes / (1024 * 1024))}MB.`,
    };
  }
  const allowed = file.allowPdf
    ? ALLOWED_UPLOAD_MIME_TYPES
    : (['image/jpeg', 'image/png', 'image/webp'] as const);

  if (!allowed.includes(file.type as never)) {
    return { valid: false, error: 'Unsupported file type.' };
  }

  // Strip path traversal characters & double extensions
  const baseName = file.name.split(/[\\/]/).pop() || 'upload';
  const sanitizedName = baseName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
  if (sanitizedName.includes('..')) {
    return { valid: false, error: 'Invalid filename.' };
  }

  return { valid: true, sanitizedName };
}
