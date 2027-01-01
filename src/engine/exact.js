/**
 * Exact arithmetic & ClassWiz S<=>D formatter.
 * Supports rational numbers, quadratic surds (a*sqrt(b)/c), linear combinations,
 * pi-multiples (p*pi/q), and continued-fraction rational recovery.
 */

export function gcd(a, b) {
  a = Math.abs(Math.trunc(a));
  b = Math.abs(Math.trunc(b));
  while (b !== 0) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a || 1;
}

/**
 * Simplify sqrt(n) into { coeff, rad } such that sqrt(n) = coeff * sqrt(rad)
 * for positive integer n.
 */
export function simplifyRadicand(n) {
  if (!Number.isInteger(n) || n < 0) return null;
  if (n === 0) return { coeff: 0, rad: 1 };
  let coeff = 1;
  let rad = n;
  for (let p = 2; p * p <= rad; p++) {
    while (rad % (p * p) === 0) {
      coeff *= p;
      rad /= p * p;
    }
  }
  return { coeff, rad };
}

/**
 * Represent an exact value as a sum of terms:
 * kind: 'surdSum' -> terms: Array<{ num: number, den: number, rad: number }> (rad=1 means rational, rad>1 squarefree)
 * kind: 'piFrac' -> { num: number, den: number } representing (num/den)*pi
 * Returns null if not representable cleanly.
 */
export function makeRational(num, den = 1) {
  if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return null;
  if (!Number.isInteger(num) || !Number.isInteger(den)) return null;
  if (num === 0) return { kind: 'surdSum', terms: [{ num: 0, den: 1, rad: 1 }] };
  if (den < 0) {
    num = -num;
    den = -den;
  }
  const g = gcd(num, den);
  return { kind: 'surdSum', terms: [{ num: num / g, den: den / g, rad: 1 }] };
}

export function makeSurdTerm(num, den, rad = 1) {
  if (!Number.isInteger(num) || !Number.isInteger(den) || !Number.isInteger(rad) || den === 0 || rad < 0) {
    return null;
  }
  if (num === 0 || rad === 0) {
    return { kind: 'surdSum', terms: [{ num: 0, den: 1, rad: 1 }] };
  }
  const simp = simplifyRadicand(rad);
  if (!simp) return null;
  let n = num * simp.coeff;
  let d = den;
  if (d < 0) {
    n = -n;
    d = -d;
  }
  const g = gcd(n, d);
  return {
    kind: 'surdSum',
    terms: [{ num: n / g, den: d / g, rad: simp.rad }],
  };
}

export function makePiFrac(num, den = 1) {
  if (!Number.isInteger(num) || !Number.isInteger(den) || den === 0) return null;
  if (num === 0) return makeRational(0, 1);
  if (den < 0) {
    num = -num;
    den = -den;
  }
  const g = gcd(num, den);
  return { kind: 'piFrac', num: num / g, den: den / g };
}

function normalizeSurdTerms(terms) {
  const byRad = new Map();
  for (const t of terms) {
    if (t.num === 0) continue;
    const simp = simplifyRadicand(t.rad);
    if (!simp) return null;
    const rad = simp.rad;
    let num = t.num * simp.coeff;
    let den = t.den;
    if (den < 0) {
      num = -num;
      den = -den;
    }
    if (!Number.isSafeInteger(num) || !Number.isSafeInteger(den)) return null;
    if (!byRad.has(rad)) {
      const g = gcd(num, den);
      byRad.set(rad, { num: num / g, den: den / g, rad });
    } else {
      const prev = byRad.get(rad);
      const nextNum = prev.num * den + num * prev.den;
      const nextDen = prev.den * den;
      if (!Number.isSafeInteger(nextNum) || !Number.isSafeInteger(nextDen)) return null;
      if (nextNum === 0) {
        byRad.delete(rad);
      } else {
        const g = gcd(nextNum, nextDen);
        byRad.set(rad, { num: nextNum / g, den: nextDen / g, rad });
      }
    }
  }
  if (byRad.size === 0) return [{ num: 0, den: 1, rad: 1 }];
  if (byRad.size > 4) return null;
  const arr = [...byRad.values()].sort((a, b) => a.rad - b.rad);
  // Prevent bloated denominators
  for (const t of arr) {
    if (Math.abs(t.den) > 100000 || Math.abs(t.num) > 1e9) return null;
  }
  return arr;
}

export function exactToNumber(ex) {
  if (!ex) return NaN;
  if (ex.kind === 'piFrac') return (ex.num / ex.den) * Math.PI;
  if (ex.kind === 'surdSum') {
    return ex.terms.reduce((acc, t) => acc + (t.num / t.den) * Math.sqrt(t.rad), 0);
  }
  return NaN;
}

export function addExact(a, b) {
  if (!a || !b) return null;
  if (a.kind === 'piFrac' && b.kind === 'piFrac') {
    return makePiFrac(a.num * b.den + b.num * a.den, a.den * b.den);
  }
  if (a.kind === 'surdSum' && b.kind === 'surdSum') {
    const terms = normalizeSurdTerms([...a.terms, ...b.terms]);
    return terms ? { kind: 'surdSum', terms } : null;
  }
  if (a.kind === 'surdSum' && a.terms.length === 1 && a.terms[0].num === 0) return b;
  if (b.kind === 'surdSum' && b.terms.length === 1 && b.terms[0].num === 0) return a;
  return null;
}

export function negExact(a) {
  if (!a) return null;
  if (a.kind === 'piFrac') return { kind: 'piFrac', num: -a.num, den: a.den };
  if (a.kind === 'surdSum') {
    return {
      kind: 'surdSum',
      terms: a.terms.map((t) => ({ num: -t.num, den: t.den, rad: t.rad })),
    };
  }
  return null;
}

export function subExact(a, b) {
  return addExact(a, negExact(b));
}

export function mulExact(a, b) {
  if (!a || !b) return null;
  const isZeroA = a.kind === 'surdSum' && a.terms.length === 1 && a.terms[0].num === 0;
  const isZeroB = b.kind === 'surdSum' && b.terms.length === 1 && b.terms[0].num === 0;
  if (isZeroA || isZeroB) return makeRational(0, 1);

  if (a.kind === 'piFrac' && b.kind === 'surdSum' && b.terms.length === 1 && b.terms[0].rad === 1) {
    return makePiFrac(a.num * b.terms[0].num, a.den * b.terms[0].den);
  }
  if (b.kind === 'piFrac' && a.kind === 'surdSum' && a.terms.length === 1 && a.terms[0].rad === 1) {
    return makePiFrac(b.num * a.terms[0].num, b.den * a.terms[0].den);
  }
  if (a.kind === 'surdSum' && b.kind === 'surdSum') {
    const prodTerms = [];
    for (const ta of a.terms) {
      for (const tb of b.terms) {
        const num = ta.num * tb.num;
        const den = ta.den * tb.den;
        const rad = ta.rad * tb.rad;
        if (!Number.isSafeInteger(num) || !Number.isSafeInteger(den) || !Number.isSafeInteger(rad)) {
          return null;
        }
        prodTerms.push({ num, den, rad });
      }
    }
    const terms = normalizeSurdTerms(prodTerms);
    return terms ? { kind: 'surdSum', terms } : null;
  }
  return null;
}

export function divExact(a, b) {
  if (!a || !b) return null;
  const isZeroB = b.kind === 'surdSum' && b.terms.length === 1 && b.terms[0].num === 0;
  if (isZeroB) return null;

  if (a.kind === 'piFrac' && b.kind === 'piFrac') {
    return makeRational(a.num * b.den, a.den * b.num);
  }
  if (a.kind === 'piFrac' && b.kind === 'surdSum' && b.terms.length === 1 && b.terms[0].rad === 1) {
    return makePiFrac(a.num * b.terms[0].den, a.den * b.terms[0].num);
  }
  if (a.kind === 'surdSum' && b.kind === 'surdSum') {
    // Single-term denominator: rationalize a / (num/den * sqrt(rad))
    if (b.terms.length === 1) {
      const tb = b.terms[0];
      const inv = makeSurdTerm(tb.den, tb.num * tb.rad, tb.rad);
      return mulExact(a, inv);
    }
    // Binomial denominator: c1*sqrt(r1) + c2*sqrt(r2) -> multiply by conjugate
    if (b.terms.length === 2) {
      const [t1, t2] = b.terms;
      const conj = { kind: 'surdSum', terms: [t1, { num: -t2.num, den: t2.den, rad: t2.rad }] };
      const denomEx = mulExact(b, conj);
      if (denomEx && denomEx.kind === 'surdSum' && denomEx.terms.length === 1 && denomEx.terms[0].rad === 1) {
        const numEx = mulExact(a, conj);
        return divExact(numEx, denomEx);
      }
    }
  }
  return null;
}

export function powExact(a, expNum) {
  if (!a || !Number.isInteger(expNum) || Math.abs(expNum) > 12) return null;
  if (expNum === 0) return makeRational(1, 1);
  if (expNum < 0) {
    const pos = powExact(a, -expNum);
    return pos ? divExact(makeRational(1, 1), pos) : null;
  }
  let res = makeRational(1, 1);
  for (let i = 0; i < expNum; i++) {
    res = mulExact(res, a);
    if (!res) return null;
  }
  return res;
}

export function sqrtExact(a) {
  if (!a || a.kind !== 'surdSum' || a.terms.length !== 1) return null;
  const t = a.terms[0];
  if (t.rad !== 1 || t.num < 0) return null;
  if (t.num === 0) return makeRational(0, 1);
  // sqrt(num / den) = sqrt(num * den) / den
  const prod = t.num * t.den;
  if (!Number.isSafeInteger(prod)) return null;
  return makeSurdTerm(1, t.den, prod);
}

/**
 * Recover a clean rational p/q from a floating point number via continued fractions.
 */
export function floatToRational(x, maxDen = 10000, tol = 1e-11) {
  if (!Number.isFinite(x)) return null;
  if (Math.abs(x) < tol) return { num: 0, den: 1 };
  if (Math.abs(x) > 1e9) return null;

  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);

  let h1 = 1, h0 = 0;
  let k1 = 0, k0 = 1;
  let b = absX;
  for (let i = 0; i < 32; i++) {
    const a = Math.floor(b);
    const h2 = a * h1 + h0;
    const k2 = a * k1 + k0;
    if (k2 > maxDen) break;
    h0 = h1; h1 = h2;
    k0 = k1; k1 = k2;
    const frac = b - a;
    if (Math.abs(absX - h1 / k1) <= tol * Math.max(1, absX)) {
      const g = gcd(h1, k1);
      return { num: sign * (h1 / g), den: k1 / g };
    }
    if (frac < 1e-15) break;
    b = 1 / frac;
  }
  if (k1 > 0 && k1 <= maxDen && Math.abs(absX - h1 / k1) <= tol * Math.max(1, absX)) {
    const g = gcd(h1, k1);
    return { num: sign * (h1 / g), den: k1 / g };
  }
  return null;
}

/**
 * Attempt to recognize a floating-point value as an exact rational, k*sqrt(m)/d, or p*pi/q.
 * Useful when intermediate floating operations still yield exact ClassWiz values.
 */
export function recognizeExact(x) {
  if (!Number.isFinite(x)) return null;
  const rat = floatToRational(x, 2000, 1e-11);
  if (rat) return makeRational(rat.num, rat.den);

  // Try pi multiples
  const piRat = floatToRational(x / Math.PI, 360, 1e-11);
  if (piRat && piRat.num !== 0) {
    return makePiFrac(piRat.num, piRat.den);
  }

  // Try k*sqrt(r)/d for small square-free radicands
  const rads = [2, 3, 5, 6, 7, 10, 11, 13, 14, 15, 17, 19, 21, 22, 23, 26, 29, 30];
  for (const r of rads) {
    const scaled = x / Math.sqrt(r);
    const sr = floatToRational(scaled, 144, 1e-11);
    if (sr && sr.num !== 0) {
      return makeSurdTerm(sr.num, sr.den, r);
    }
  }
  return null;
}

/**
 * Format an exact object into a ClassWiz display string, e.g. "√2/2", "-3/4", "2√3", "(√6+√2)/4", "π/4".
 */
export function formatExact(ex) {
  if (!ex) return null;
  if (ex.kind === 'piFrac') {
    const { num, den } = ex;
    if (num === 0) return '0';
    const sign = num < 0 ? '-' : '';
    const absN = Math.abs(num);
    const nStr = absN === 1 ? '' : String(absN);
    return den === 1 ? `${sign}${nStr}π` : `${sign}${nStr}π/${den}`;
  }
  if (ex.kind === 'surdSum') {
    const terms = ex.terms;
    if (terms.length === 1) {
      const t = terms[0];
      if (t.num === 0) return '0';
      const sign = t.num < 0 ? '-' : '';
      const absN = Math.abs(t.num);
      if (t.rad === 1) {
        return t.den === 1 ? `${sign}${absN}` : `${sign}${absN}/${t.den}`;
      }
      const coeff = absN === 1 ? '' : String(absN);
      const body = `${coeff}√${t.rad}`;
      return t.den === 1 ? `${sign}${body}` : `${sign}${body}/${t.den}`;
    }

    // Multiple terms: check if all share the same denominator for cleaner ClassWiz display
    const commonDen = terms.reduce((acc, t) => (acc * t.den) / gcd(acc, t.den), 1);
    if (commonDen > 1 && commonDen <= 120) {
      const numParts = terms.map((t, idx) => {
        const scaled = (t.num * commonDen) / t.den;
        const sign = scaled < 0 ? '-' : idx === 0 ? '' : '+';
        const absS = Math.abs(scaled);
        const body = t.rad === 1 ? String(absS) : `${absS === 1 ? '' : absS}√${t.rad}`;
        return `${sign}${body}`;
      });
      return `(${numParts.join('')})/${commonDen}`;
    }

    return terms
      .map((t, idx) => {
        const sign = t.num < 0 ? '-' : idx === 0 ? '' : '+';
        const absN = Math.abs(t.num);
        let body;
        if (t.rad === 1) {
          body = t.den === 1 ? `${absN}` : `${absN}/${t.den}`;
        } else {
          const coeff = absN === 1 ? '' : String(absN);
          body = t.den === 1 ? `${coeff}√${t.rad}` : `${coeff}√${t.rad}/${t.den}`;
        }
        return `${sign}${body}`;
      })
      .join('');
  }
  return null;
}

/**
 * Format a floating-point number in authentic ClassWiz style (up to 10 significant digits, clean rounding of near-zero noise).
 */
export function formatDecimal(val) {
  if (typeof val !== 'number' || Number.isNaN(val)) return 'Math ERROR';
  if (!Number.isFinite(val)) return val > 0 ? '∞' : '-∞';
  if (Object.is(val, -0) || Math.abs(val) < 1e-13) return '0';

  // Clean tiny floating-point noise like 0.30000000000000004 or 1.9999999999999998
  const abs = Math.abs(val);
  if (abs >= 1e10 || (abs > 0 && abs < 1e-4)) {
    const expStr = val.toExponential(9);
    return expStr.replace(/\.?0+e/, 'e').replace(/e\+/, '×10^').replace(/e-/, '×10^-');
  }

  const fixed = Number(val.toPrecision(10));
  return String(fixed);
}

/**
 * Format DMS (Degrees Minutes Seconds) from decimal degrees.
 */
export function formatDMS(degVal) {
  if (!Number.isFinite(degVal)) return 'Math ERROR';
  const sign = degVal < 0 ? '-' : '';
  const abs = Math.abs(degVal);
  let d = Math.floor(abs);
  const remM = (abs - d) * 60;
  let m = Math.floor(remM + 1e-11);
  let s = Math.max(0, (remM - m) * 60);
  let sRounded = Number(s.toFixed(2));
  if (sRounded >= 60) {
    sRounded = 0;
    m += 1;
  }
  if (m >= 60) {
    m -= 60;
    d += 1;
  }
  if (Object.is(sRounded, -0)) sRounded = 0;
  return `${sign}${d}°${m}'${sRounded}"`;
}

/**
 * Exact trig lookup in degrees (for multiples of 15 degrees).
 */
export function exactTrigDeg(fn, deg) {
  if (!Number.isFinite(deg)) return null;
  // Check if deg is close to an integer multiple of 15
  const kFloat = deg / 15;
  const kInt = Math.round(kFloat);
  if (Math.abs(kFloat - kInt) > 1e-11) return null;
  const mod = ((kInt % 24) + 24) % 24; // 0..23 representing 0..345 in 15 deg steps

  // Exact sin for 0, 15, 30, 45, 60, 75, 90
  const sinQ1 = (step) => {
    switch (step) {
      case 0: return makeRational(0, 1);
      case 1: return { kind: 'surdSum', terms: [{ num: 1, den: 4, rad: 6 }, { num: -1, den: 4, rad: 2 }] }; // (√6-√2)/4
      case 2: return makeRational(1, 2);
      case 3: return makeSurdTerm(1, 2, 2); // √2/2
      case 4: return makeSurdTerm(1, 2, 3); // √3/2
      case 5: return { kind: 'surdSum', terms: [{ num: 1, den: 4, rad: 6 }, { num: 1, den: 4, rad: 2 }] }; // (√6+√2)/4
      case 6: return makeRational(1, 1);
      default: return null;
    }
  };

  const sinExact = (m) => {
    if (m <= 6) return sinQ1(m);
    if (m <= 12) return sinQ1(12 - m);
    if (m <= 18) return negExact(sinQ1(m - 12));
    return negExact(sinQ1(24 - m));
  };

  if (fn === 'sin') return sinExact(mod);
  if (fn === 'cos') return sinExact((mod + 6) % 24);
  if (fn === 'tan') {
    if (mod === 6 || mod === 18) return null; // undefined
    return divExact(sinExact(mod), sinExact((mod + 6) % 24));
  }
  return null;
}

/**
 * Exact inverse trig returning DEG / RAD / GRAD exact value when standard value hits.
 */
export function exactInvTrig(fn, x, angleMode) {
  if (!Number.isFinite(x)) return null;
  const candidates = [];
  if (fn === 'asin') {
    if (x < -1 - 1e-12 || x > 1 + 1e-12) return null;
    const degList = [0, 15, 30, 45, 60, 75, 90, -15, -30, -45, -60, -75, -90];
    for (const d of degList) {
      const rad = (d * Math.PI) / 180;
      if (Math.abs(Math.sin(rad) - x) < 1e-11) {
        candidates.push(d);
        break;
      }
    }
  } else if (fn === 'acos') {
    if (x < -1 - 1e-12 || x > 1 + 1e-12) return null;
    const degList = [0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180];
    for (const d of degList) {
      const rad = (d * Math.PI) / 180;
      if (Math.abs(Math.cos(rad) - x) < 1e-11) {
        candidates.push(d);
        break;
      }
    }
  } else if (fn === 'atan') {
    const degList = [0, 15, 30, 45, 60, 75, -15, -30, -45, -60, -75];
    for (const d of degList) {
      const rad = (d * Math.PI) / 180;
      if (Math.abs(Math.tan(rad) - x) < 1e-11) {
        candidates.push(d);
        break;
      }
    }
  }
  if (candidates.length === 0) return null;
  const d = candidates[0];
  if (angleMode === 'DEG') return makeRational(d, 1);
  if (angleMode === 'GRAD') return makeRational(d * 10, 9);
  if (angleMode === 'RAD') return makePiFrac(d, 180);
  return null;
}
