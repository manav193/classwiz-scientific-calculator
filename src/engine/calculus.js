/**
 * Mode 5 — Numerical Calculus & Function Table Engine.
 * - Adaptive 15-point Gauss-Kronrod (G7-K15) Quadrature for definite integrals
 * - Richardson-extrapolated central finite difference for numerical derivatives
 * - Function table generator f(x) / g(x)
 */
import { compileFunctionX } from './parser.js';

// Gauss-Kronrod G7-K15 nodes & weights on [-1, 1]
const GK_X = [
  0.0,
  0.20778495500789847,
  0.40584515137739717,
  0.5860872354676911,
  0.7415311855993945,
  0.8648644233597691,
  0.9491079123427585,
  0.9914553711208126,
];

const GK_W15 = [
  0.20948214108472782,
  0.20443294007529889,
  0.19035057806478541,
  0.1690047266392679,
  0.14065325971552592,
  0.10479001032225018,
  0.06309209262997856,
  0.022935322010529224,
];

const GK_W7 = [
  0.4179591836734694,
  0.0,
  0.38183005050511894,
  0.0,
  0.27970539148927664,
  0.0,
  0.1294849661688697,
  0.0,
];

function gk15Panel(f, a, b) {
  const center = 0.5 * (a + b);
  const half = 0.5 * (b - a);
  const fCenter = f(center);
  let res15 = GK_W15[0] * fCenter;
  let res7 = GK_W7[0] * fCenter;

  for (let i = 1; i < GK_X.length; i++) {
    const dx = half * GK_X[i];
    const fSum = f(center - dx) + f(center + dx);
    res15 += GK_W15[i] * fSum;
    if (GK_W7[i] !== 0) res7 += GK_W7[i] * fSum;
  }

  const integral = res15 * half;
  const err = Math.abs(integral - res7 * half);
  return { integral, err };
}

function adaptiveGK(f, a, b, tol, depth, maxDepth) {
  const { integral, err } = gk15Panel(f, a, b);
  if (!Number.isFinite(integral)) throw new Error('Math ERROR');
  if (err <= tol || depth >= maxDepth || Math.abs(b - a) < 1e-14) {
    return { value: integral, error: err };
  }
  const mid = 0.5 * (a + b);
  const left = adaptiveGK(f, a, mid, tol * 0.5, depth + 1, maxDepth);
  const right = adaptiveGK(f, mid, b, tol * 0.5, depth + 1, maxDepth);
  return {
    value: left.value + right.value,
    error: left.error + right.error,
  };
}

export function integrateDefinite(expr, a, b, { angleMode = 'DEG', vars = {}, tol = 1e-10 } = {}) {
  if (!Number.isFinite(a) || !Number.isFinite(b)) throw new Error('Math ERROR');
  if (a === b) return { value: 0, error: 0 };
  const f = compileFunctionX(expr, angleMode, vars);
  const sign = a > b ? -1 : 1;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const res = adaptiveGK(f, lo, hi, tol, 0, 14);
  const val = sign * res.value;
  return {
    value: Math.abs(val) < 1e-13 ? 0 : val,
    error: res.error,
  };
}

export function differentiateAt(expr, x0, { angleMode = 'DEG', vars = {} } = {}) {
  if (!Number.isFinite(x0)) throw new Error('Math ERROR');
  const f = compileFunctionX(expr, angleMode, vars);
  const scale = Math.max(1, Math.abs(x0));
  const h = scale * 1e-4;

  // Central difference at h and h/2 + Richardson extrapolation (O(h^4) -> O(h^6) via 5-point stencil)
  const d1 = (f(x0 + h) - f(x0 - h)) / (2 * h);
  const h2 = h / 2;
  const d2 = (f(x0 + h2) - f(x0 - h2)) / (2 * h2);
  const richardson1 = (4 * d2 - d1) / 3;

  // 5-point stencil for ultra-high accuracy
  const h5 = scale * 1e-3;
  const d5 = (-f(x0 + 2 * h5) + 8 * f(x0 + h5) - 8 * f(x0 - h5) + f(x0 - 2 * h5)) / (12 * h5);
  const h5Half = h5 / 2;
  const d5Half = (-f(x0 + 2 * h5Half) + 8 * f(x0 + h5Half) - 8 * f(x0 - h5Half) + f(x0 - 2 * h5Half)) / (12 * h5Half);
  const val = (16 * d5Half - d5) / 15;

  if (!Number.isFinite(val)) {
    if (Number.isFinite(richardson1)) return Math.abs(richardson1) < 1e-12 ? 0 : richardson1;
    throw new Error('Math ERROR');
  }
  return Math.abs(val) < 1e-11 ? 0 : val;
}

export function generateFunctionTable(exprF, exprG, start, end, step, { angleMode = 'DEG', vars = {} } = {}) {
  if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(step) || step === 0) {
    throw new Error('Invalid range/step');
  }
  if ((end > start && step < 0) || (end < start && step > 0)) {
    throw new Error('Step sign mismatch');
  }

  const fnF = compileFunctionX(exprF, angleMode, vars);
  const fnG = exprG && exprG.trim() ? compileFunctionX(exprG, angleMode, vars) : null;

  const rows = [];
  const maxRows = 200;
  const dir = step > 0 ? 1 : -1;
  for (let i = 0; i < maxRows; i++) {
    const x = Number((start + i * step).toPrecision(12));
    if (dir > 0 ? x > end + Math.abs(step) * 1e-9 : x < end - Math.abs(step) * 1e-9) break;
    let fx;
    let gx = null;
    try {
      const val = fnF(x);
      fx = Number.isFinite(val) ? val : 'ERROR';
    } catch {
      fx = 'ERROR';
    }
    if (fnG) {
      try {
        const valG = fnG(x);
        gx = Number.isFinite(valG) ? valG : 'ERROR';
      } catch {
        gx = 'ERROR';
      }
    }
    rows.push({ x, fx, gx });
  }
  return rows;
}
