// Number formatting matching the original's Python f-strings ('%.Nf' = round-half-even on the exact value).
export function fixed(x, n) {
  if (!Number.isFinite(x)) return Number.isNaN(x) ? 'nan' : x > 0 ? 'inf' : '-inf';
  const negative = x < 0 || Object.is(x, -0);
  const ax = Math.abs(x);
  // ax = m * 2^e exactly
  const buf = new DataView(new ArrayBuffer(8)); buf.setFloat64(0, ax);
  const bits = buf.getBigUint64(0);
  const expBits = Number((bits >> 52n) & 0x7ffn);
  let m = bits & ((1n << 52n) - 1n);
  let e;
  if (expBits === 0) { e = -1074; } else { m |= 1n << 52n; e = expBits - 1075; }
  const scale = 10n ** BigInt(n);
  let q;
  if (e >= 0) {
    q = (m << BigInt(e)) * scale;
  } else {
    const den = 1n << BigInt(-e);
    const numr = m * scale;
    q = numr / den;
    const r = numr % den;
    if (2n * r > den || (2n * r === den && (q & 1n) === 1n)) q += 1n;
  }
  let s = q.toString();
  if (n > 0) { s = s.padStart(n + 1, '0'); s = s.slice(0, -n) + '.' + s.slice(-n); }
  return (negative ? '-' : '') + s;
}

// Display strings the original UI showed.
export const formatEquipLoad = (v) => fixed(v, 2);
export const formatCastSpeed = (v) => fixed(v, 2);
export const formatWeight = (v) => fixed(v, 1);
export const formatLoadPercent = (ratio) => `${fixed(ratio * 100, 1)}%`;
