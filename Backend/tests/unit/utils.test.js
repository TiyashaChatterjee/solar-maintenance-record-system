const { sanitizeCsvCell, toCsv } = require('../../src/utils/csvExporter');
const { addDays, generateCode } = require('../../src/utils/codeGenerator');

describe('csvExporter unit tests', () => {
  test('escapes spreadsheet formula injection prefixes cleanly', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe(`"'=CMD(""calc"")"`);
    expect(sanitizeCsvCell('+1+2')).toBe(`"'+1+2"`);
    expect(sanitizeCsvCell('-SUM(A1)')).toBe(`"'-SUM(A1)"`);
    expect(sanitizeCsvCell('@alert')).toBe(`"'@alert"`);
  });

  test('renders headers and rows into RFC 4180 CSV', () => {
    const csv = toCsv(
      [
        { key: 'code', label: 'Panel Code' },
        { key: 'notes', label: 'Notes' },
      ],
      [{ code: 'SP-001', notes: 'Cleaned, inspected' }]
    );
    expect(csv).toBe('"Panel Code","Notes"\r\n"SP-001","Cleaned, inspected"');
  });
});

describe('codeGenerator unit tests', () => {
  test('addDays shifts date accurately without mutating source', () => {
    const base = new Date('2026-01-01T00:00:00.000Z');
    const next = addDays(base, 90);
    expect(base.toISOString()).toBe('2026-01-01T00:00:00.000Z');
    expect(next.toISOString().startsWith('2026-04-01')).toBe(true);
  });

  test('generateCode prefixes with year and 6-char hex', () => {
    const code = generateCode('MT');
    expect(code).toMatch(/^MT-\d{4}-[0-9A-F]{6}$/);
  });
});
