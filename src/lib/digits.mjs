// Keep the source manuscripts intact, but display decimal figures consistently.
export function decimalDigits(value) {
  return String(value).replace(/[\u0e50-\u0e59\uff10-\uff19]/g, c => String(c.charCodeAt(0) & 15));
}
