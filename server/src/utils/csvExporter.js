/**
 * Sanitizes CSV cell values against spreadsheet formula injection (=, +, -, @, tab, CR)
 * and properly escapes quotes and delimiters.
 */
function sanitizeCsvCell(value) {
  if (value === null || value === undefined) return '""';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Converts an array of flat row objects into RFC 4180 CSV text.
 * @param {string[]} headers
 * @param {Array<Object>} rows
 * @returns {string}
 */
function toCsv(headers, rows) {
  const headerLine = headers.map((h) => sanitizeCsvCell(h.label)).join(',');
  const dataLines = rows.map((row) =>
    headers.map((h) => sanitizeCsvCell(row[h.key])).join(',')
  );
  return [headerLine, ...dataLines].join('\r\n');
}

module.exports = {
  sanitizeCsvCell,
  toCsv,
};
