/**
 * Mode 4 — Equation Solver Engine.
 * Supports Quadratic (ax^2+bx+c=0), Cubic (ax^3+bx^2+cx+d=0) with complex roots,
 * and Simultaneous Linear Equations (2x2 and 3x3).
 */
import { Complex } from './complex.js';
import { formatDecimal } from './exact.js';

export function solveQuadratic(a, b, c) {
  if (![a, b, c].every(Number.isFinite)) throw new Error('Invalid coefficients');
  if (Math.abs(a) < 1e-15) {
    if (Math.abs(b) < 1e-15) {
      return {
        type: 'degenerate',
        roots: [],
        message: Math.abs(c) < 1e-15 ? 'Infinite solutions (0 = 0)' : 'No solution',
      };
    }
    const x = -c / b;
    return {
      type: 'linear',
      roots: [new Complex(x, 0)],
      discriminant: null,
    };
  }

  const disc = b * b - 4 * a * c;
  let roots;
  if (disc >= 0) {
    const s = Math.sqrt(disc);
    // Citardauq formula avoids catastrophic cancellation when b^2 >> 4ac
    const q = -0.5 * (b + (b >= 0 ? 1 : -1) * s);
    let r1;
    let r2;
    if (Math.abs(q) < 1e-15) {
      r1 = 0;
      r2 = 0;
    } else {
      r1 = q / a;
      r2 = c / q;
    }
    const [x1, x2] = r1 >= r2 ? [r1, r2] : [r2, r1];
    roots = [new Complex(x1, 0), new Complex(x2, 0)];
  } else {
    const s = Math.sqrt(-disc) / (2 * a);
    const re = -b / (2 * a);
    roots = [new Complex(re, Math.abs(s)), new Complex(re, -Math.abs(s))];
  }

  const vx = -b / (2 * a);
  const vy = a * vx * vx + b * vx + c;
  return {
    type: 'quadratic',
    discriminant: disc,
    roots,
    vertex: { x: vx, y: vy, extremum: a > 0 ? 'Minimum' : 'Maximum' },
  };
}

function polishRealRoot(a, b, c, d, x0) {
  let x = x0;
  for (let i = 0; i < 8; i++) {
    const fx = ((a * x + b) * x + c) * x + d;
    const dfx = (3 * a * x + 2 * b) * x + c;
    if (Math.abs(dfx) < 1e-15) break;
    const next = x - fx / dfx;
    if (Math.abs(next - x) < 1e-14) return next;
    x = next;
  }
  return x;
}

export function solveCubic(a, b, c, d) {
  if (![a, b, c, d].every(Number.isFinite)) throw new Error('Invalid coefficients');
  if (Math.abs(a) < 1e-15) return solveQuadratic(b, c, d);

  // Depressed cubic: t^3 + p*t + q = 0 via x = t - b/(3a)
  const A = b / a;
  const B = c / a;
  const C = d / a;

  const p = B - (A * A) / 3;
  const q = (2 * A * A * A) / 27 - (A * B) / 3 + C;
  const disc = (q * q) / 4 + (p * p * p) / 27;
  const shift = -A / 3;

  let roots = [];
  if (disc > 1e-13) {
    // 1 real root, 2 complex conjugate roots
    const sqrtD = Math.sqrt(disc);
    const u = Math.cbrt(-q / 2 + sqrtD);
    const v = Math.cbrt(-q / 2 - sqrtD);
    const r1 = polishRealRoot(a, b, c, d, u + v + shift);
    // Deflate to quadratic (x - r1)(a*x^2 + b2*x + c2) = 0
    const b2 = b + a * r1;
    const c2 = c + b2 * r1;
    const quad = solveQuadratic(a, b2, c2);
    roots = [new Complex(r1, 0), ...quad.roots];
  } else if (Math.abs(disc) <= 1e-13) {
    // Multiple real roots
    if (Math.abs(p) < 1e-13 && Math.abs(q) < 1e-13) {
      roots = [new Complex(shift, 0), new Complex(shift, 0), new Complex(shift, 0)];
    } else {
      const u = Math.cbrt(-q / 2);
      const r1 = 2 * u + shift;
      const r2 = -u + shift;
      roots = [new Complex(r1, 0), new Complex(r2, 0), new Complex(r2, 0)];
    }
  } else {
    // 3 distinct real roots (Vieta trigonometric solution)
    const r = Math.sqrt((-p * p * p) / 27);
    const cosArg = Math.max(-1, Math.min(1, -q / (2 * r)));
    const phi = Math.acos(cosArg);
    const m = 2 * Math.sqrt(-p / 3);
    const raw = [
      m * Math.cos(phi / 3) + shift,
      m * Math.cos((phi + 2 * Math.PI) / 3) + shift,
      m * Math.cos((phi + 4 * Math.PI) / 3) + shift,
    ];
    roots = raw
      .map((x) => new Complex(polishRealRoot(a, b, c, d, x), 0))
      .sort((u, v) => v.re - u.re);
  }

  return {
    type: 'cubic',
    discriminant: disc,
    roots,
  };
}

/**
 * Solve n x n linear system Ax = b using Gauss-Jordan RREF with partial pivoting.
 */
export function solveLinearSystem(matrixA, vectorB) {
  const n = vectorB.length;
  if (matrixA.length !== n || matrixA.some((row) => row.length !== n)) {
    throw new Error('Dimension ERROR');
  }
  const aug = matrixA.map((row, i) => [...row.map(Number), Number(vectorB[i])]);
  if (aug.some((row) => row.some((v) => !Number.isFinite(v)))) {
    throw new Error('Invalid coefficients');
  }

  let pivotRowIdx = 0;
  for (let col = 0; col < n && pivotRowIdx < n; col++) {
    let bestRow = pivotRowIdx;
    for (let r = pivotRowIdx + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[bestRow][col])) bestRow = r;
    }
    if (Math.abs(aug[bestRow][col]) < 1e-12) {
      continue;
    }
    [aug[pivotRowIdx], aug[bestRow]] = [aug[bestRow], aug[pivotRowIdx]];
    const piv = aug[pivotRowIdx][col];
    for (let j = col; j <= n; j++) aug[pivotRowIdx][j] /= piv;
    for (let r = 0; r < n; r++) {
      if (r === pivotRowIdx) continue;
      const factor = aug[r][col];
      for (let j = col; j <= n; j++) aug[r][j] -= factor * aug[pivotRowIdx][j];
    }
    pivotRowIdx++;
  }

  // Verify rank & consistency
  let rank = 0;
  for (let r = 0; r < n; r++) {
    const allZeroCoeff = aug[r].slice(0, n).every((v) => Math.abs(v) < 1e-10);
    if (allZeroCoeff) {
      if (Math.abs(aug[r][n]) > 1e-9) {
        return { status: 'no-solution', message: 'No Solution (Inconsistent)', solution: null };
      }
    } else {
      rank++;
    }
  }

  if (rank < n) {
    return { status: 'infinite-solutions', message: 'Infinite Solutions (Dependent)', solution: null };
  }

  const solution = aug.map((row) => (Math.abs(row[n]) < 1e-12 ? 0 : row[n]));
  return {
    status: 'unique',
    solution,
    formatted: solution.map((v) => formatDecimal(v)),
  };
}
