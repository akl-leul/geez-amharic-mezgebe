/** Ethiopic numerals ↔ integers (port of pipeline/mezgebe/numerals.py). ፻ multiplies the digits before it; ፼ everything before it. */
const ONES = Array.from({ length: 9 }, (_, i) => String.fromCodePoint(0x1369 + i));   // ፩..፱
const TENS = Array.from({ length: 9 }, (_, i) => String.fromCodePoint(0x1372 + i));   // ፲..፺
export const HUNDRED = "፻";
export const TEN_THOUSAND = "፼";

const two = (n: number) => (Math.floor(n / 10) ? TENS[Math.floor(n / 10) - 1] : "") + (n % 10 ? ONES[(n % 10) - 1] : "");

export function toEthiopic(n: number): string {
  if (!Number.isInteger(n) || n <= 0) throw new Error("Ethiopic numerals have no zero or negatives");
  const pairs: number[] = [];
  for (let x = n; x; x = Math.floor(x / 10000)) pairs.push(x % 10000);
  let out = "";
  for (let k = pairs.length - 1; k >= 0; k--) {
    const p = pairs[k];
    if (!(k > 0 && p === 1 && !out) && p) {
      const hi = Math.floor(p / 100), lo = p % 100;
      if (hi) out += (hi === 1 ? "" : two(hi)) + HUNDRED;
      out += two(lo);
    }
    if (k > 0) out += TEN_THOUSAND;
  }
  return out;
}

export function fromEthiopic(s: string): number {
  let result = 0, group = 0, cur = 0;
  for (const ch of s) {
    const o = ONES.indexOf(ch), t = TENS.indexOf(ch);
    if (o >= 0) cur += o + 1;
    else if (t >= 0) cur += (t + 1) * 10;
    else if (ch === HUNDRED) { group += (cur || 1) * 100; cur = 0; }
    else if (ch === TEN_THOUSAND) { result = (result + group + cur || 1) * 10000; group = cur = 0; }
    else throw new Error(`not an Ethiopic numeral: ${ch}`);
  }
  return result + group + cur;
}
