/** Convert a human-readable label into lowercase snake_case matching sample.html conventions. */
export function toSnakeCase(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/** Format the rendered placeholder or literal value for HTML output. */
export function formatFieldToken(key: string, isLiteral: boolean): string {
  if (isLiteral) return key;
  const clean = toSnakeCase(key) || 'field';
  return `\${${clean}}`;
}

/** Suggest a sensible default sample value from field metadata. */
export function suggestSampleValue(label: string, key: string, type: 'text' | 'boxed' | 'checkbox'): string {
  if (type === 'checkbox') return '✔';
  const k = (key || label).toLowerCase();
  if (k.includes('pan')) return 'AABCA1234E';
  if (k.includes('pin') || k.includes('zip')) return '400063';
  if (k.includes('mobile') || k.includes('phone')) return '9820112233';
  if (k.includes('email')) return 'user@example.com';
  if (k.includes('branch_code')) return '0086';
  if (k.includes('date') || k.includes('dob')) return '01011990';
  if (k.includes('city')) return 'MUMBAI';
  if (k.includes('state')) return 'MAHARASHTRA';
  if (k.includes('code')) return 'CODE01';
  return (label || key || 'SAMPLE').toUpperCase();
}
