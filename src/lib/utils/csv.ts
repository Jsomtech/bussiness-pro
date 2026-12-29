/**
 * Safe RFC-4180 CSV serializer with spreadsheet formula-injection protection.
 * Leading =, +, -, @ characters in string cells are prefixed with an apostrophe
 * so exported CSVs cannot trigger formula execution in Excel/Sheets.
 */
export function serializeToCsv(
  headers: { key: string; label: string }[],
  rows: Record<string, unknown>[]
): string {
  const escapeCell = (raw: unknown): string => {
    if (raw === null || raw === undefined) return '';
    let str = String(raw);
    if (/^[=+\-@\t\r]/.test(str) && Number.isNaN(Number(str))) {
      str = `'${str}`;
    }
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headerLine = headers.map((h) => escapeCell(h.label)).join(',');
  const dataLines = rows.map((row) =>
    headers.map((h) => escapeCell(row[h.key])).join(',')
  );

  return [headerLine, ...dataLines].join('\r\n');
}
