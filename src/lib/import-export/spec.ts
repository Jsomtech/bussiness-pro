export const IMPORT_TEMPLATE_COLUMNS = [
  'Product Name',
  'SKU',
  'Barcode',
  'Category',
  'Supplier',
  'Number of Cartons',
  'Purchase Price Per Carton',
  'Loading Fee Per Carton',
  'Additional Costs',
  'Dozens Per Carton',
  'Pieces Per Dozen',
  'Total Quantity',
  'Cost Per Carton',
  'Cost Per Dozen',
  'Cost Per Piece',
  'Desired Profit',
  'Profit Type',
  'Selling Price',
  'Minimum Selling Price',
  'Currency',
] as const;

export type ImportColumnHeader = (typeof IMPORT_TEMPLATE_COLUMNS)[number];

export const TEMPLATE_FILENAMES = {
  xlsx: 'Ganacsi_Pro_Product_Import_Template.xlsx',
  csv: 'Ganacsi_Pro_Product_Import_Template.csv',
  docx: 'Ganacsi_Pro_Product_Import_Template.docx',
} as const;

export type SupportedBulkFormat = keyof typeof TEMPLATE_FILENAMES;

export const SAMPLE_PRODUCT_ROW: Record<ImportColumnHeader, string | number> = {
  'Product Name': 'Bariis Basmati Premium / Cooking Oil Pack',
  SKU: 'GP-SAMPLE-001',
  Barcode: '6291003400125',
  Category: 'Raashin & Cunto (Groceries)',
  Supplier: 'Barwaaqo Imports Baidoa',
  'Number of Cartons': 10,
  'Purchase Price Per Carton': 200,
  'Loading Fee Per Carton': 10,
  'Additional Costs': 0,
  'Dozens Per Carton': 20,
  'Pieces Per Dozen': 12,
  'Total Quantity': 200,
  'Cost Per Carton': 210,
  'Cost Per Dozen': 10.5,
  'Cost Per Piece': 0.875,
  'Desired Profit': 3,
  'Profit Type': 'fixed_profit',
  'Selling Price': 13.5,
  'Minimum Selling Price': 11,
  Currency: 'USD',
};

export const TEMPLATE_INSTRUCTIONS = [
  '1. Do not rename or remove the 20 column headers on row 1 (or the structured Word table header row).',
  '2. Required columns: Product Name, SKU, Number of Cartons (>0), Purchase Price Per Carton (>=0), Dozens Per Carton (>0), Pieces Per Dozen (>0), Currency (3-letter ISO e.g. USD, SOS).',
  '3. Profit Type must be one of: fixed_profit, markup_percent, margin_percent, or manual.',
  '4. Ganacsi Pro automatically recalculates Total Quantity, Cost Per Carton, Cost Per Dozen, Cost Per Piece, and Selling Price on the server to prevent spreadsheet calculation errors.',
  '5. Minimum Selling Price protects against unauthorized discounting in POS (leave 0 or empty to auto-set Cost + 5%).',
  '6. Tilmaan (Af-Soomaali): Ha beddelin magacyada tiirarka (headers). Geli qiimaha kartoonka, kharashka xammaalka (Loading Fee), iyo tirada darzanka kartoonkiiba; nidaamku si toos ah ayuu u xisaabinayaa qiimaha dhabta ah.',
];
