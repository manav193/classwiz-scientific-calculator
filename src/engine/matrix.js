/**
 * Mode 3 — Matrix (up to 3x3) & Vector (2D/3D) Engine.
 * Supports MatA, MatB, MatC (Det, Inverse, Transpose, Add, Sub, Mul, Scalar)
 * and VctA, VctB, VctC (Dot, Cross, Magnitude, Angle, Unit).
 */
import { formatDecimal, recognizeExact, formatExact } from './exact.js';
import { angleToRad, radToAngle } from './complex.js';

export function createMatrix(rows, cols, fill = 0) {
  return {
    kind: 'matrix',
    rows,
    cols,
    data: Array.from({ length: rows }, () => Array.from({ length: cols }, () => fill)),
  };
}

export function createVector(dim = 3, fill = 0) {
  return {
    kind: 'vector',
    dim,
    data: Array.from({ length: dim }, () => fill),
  };
}

export function cloneMatrix(m) {
  return {
    kind: 'matrix',
    rows: m.rows,
    cols: m.cols,
    data: m.data.map((r) => [...r]),
  };
}

export function determinant(m) {
  if (m.rows !== m.cols) throw new Error('Dimension ERROR');
  const d = m.data;
  const n = m.rows;
  if (n === 1) return d[0][0];
  if (n === 2) return d[0][0] * d[1][1] - d[0][1] * d[1][0];
  if (n === 3) {
    return (
      d[0][0] * (d[1][1] * d[2][2] - d[1][2] * d[2][1]) -
      d[0][1] * (d[1][0] * d[2][2] - d[1][2] * d[2][0]) +
      d[0][2] * (d[1][0] * d[2][1] - d[1][1] * d[2][0])
    );
  }
  throw new Error('Dimension ERROR');
}

export function transposeMatrix(m) {
  const out = createMatrix(m.cols, m.rows);
  for (let r = 0; r < m.rows; r++) {
    for (let c = 0; c < m.cols; c++) {
      out.data[c][r] = m.data[r][c];
    }
  }
  return out;
}

export function inverseMatrix(m) {
  if (m.rows !== m.cols) throw new Error('Dimension ERROR');
  const n = m.rows;
  const det = determinant(m);
  if (Math.abs(det) < 1e-12) throw new Error('Math ERROR (Singular)');

  if (n === 1) {
    const out = createMatrix(1, 1);
    out.data[0][0] = 1 / m.data[0][0];
    return out;
  }

  // Gauss-Jordan elimination on [A | I]
  const aug = m.data.map((row, i) => [
    ...row,
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[pivotRow][col])) pivotRow = r;
    }
    if (Math.abs(aug[pivotRow][col]) < 1e-12) throw new Error('Math ERROR (Singular)');
    [aug[col], aug[pivotRow]] = [aug[pivotRow], aug[col]];

    const piv = aug[col][col];
    for (let j = 0; j < 2 * n; j++) aug[col][j] /= piv;

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      for (let j = 0; j < 2 * n; j++) {
        aug[r][j] -= factor * aug[col][j];
      }
    }
  }

  const out = createMatrix(n, n);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const v = aug[r][c + n];
      out.data[r][c] = Math.abs(v) < 1e-12 ? 0 : v;
    }
  }
  return out;
}

export function addMatrix(a, b, sign = 1) {
  if (a.rows !== b.rows || a.cols !== b.cols) throw new Error('Dimension ERROR');
  const out = createMatrix(a.rows, a.cols);
  for (let r = 0; r < a.rows; r++) {
    for (let c = 0; c < a.cols; c++) {
      out.data[r][c] = a.data[r][c] + sign * b.data[r][c];
    }
  }
  return out;
}

export function mulMatrix(a, b) {
  if (a.cols !== b.rows) throw new Error('Dimension ERROR');
  const out = createMatrix(a.rows, b.cols);
  for (let r = 0; r < a.rows; r++) {
    for (let c = 0; c < b.cols; c++) {
      let sum = 0;
      for (let k = 0; k < a.cols; k++) sum += a.data[r][k] * b.data[k][c];
      out.data[r][c] = Math.abs(sum) < 1e-12 ? 0 : sum;
    }
  }
  return out;
}

export function scaleMatrix(m, s) {
  const out = createMatrix(m.rows, m.cols);
  for (let r = 0; r < m.rows; r++) {
    for (let c = 0; c < m.cols; c++) {
      out.data[r][c] = m.data[r][c] * s;
    }
  }
  return out;
}

export function addVector(a, b, sign = 1) {
  if (a.dim !== b.dim) throw new Error('Dimension ERROR');
  return {
    kind: 'vector',
    dim: a.dim,
    data: a.data.map((v, i) => v + sign * b.data[i]),
  };
}

export function scaleVector(v, s) {
  return {
    kind: 'vector',
    dim: v.dim,
    data: v.data.map((x) => x * s),
  };
}

export function dotVector(a, b) {
  if (a.dim !== b.dim) throw new Error('Dimension ERROR');
  return a.data.reduce((acc, v, i) => acc + v * b.data[i], 0);
}

export function crossVector(a, b) {
  const va = a.dim === 2 ? [a.data[0], a.data[1], 0] : a.data;
  const vb = b.dim === 2 ? [b.data[0], b.data[1], 0] : b.data;
  if (va.length !== 3 || vb.length !== 3) throw new Error('Dimension ERROR');
  return {
    kind: 'vector',
    dim: 3,
    data: [
      va[1] * vb[2] - va[2] * vb[1],
      va[2] * vb[0] - va[0] * vb[2],
      va[0] * vb[1] - va[1] * vb[0],
    ],
  };
}

export function magVector(v) {
  return Math.hypot(...v.data);
}

export function angleBetweenVectors(a, b, angleMode = 'DEG') {
  const ma = magVector(a);
  const mb = magVector(b);
  if (ma === 0 || mb === 0) throw new Error('Math ERROR');
  const cosT = Math.max(-1, Math.min(1, dotVector(a, b) / (ma * mb)));
  return radToAngle(Math.acos(cosT), angleMode);
}

export function formatMatrixOrVector(val, { exact = false } = {}) {
  const fmt = (x) => {
    const clean = Math.abs(x) < 1e-12 ? 0 : x;
    if (exact) {
      const ex = recognizeExact(clean);
      if (ex) {
        const s = formatExact(ex);
        if (s) return s;
      }
    }
    return formatDecimal(clean);
  };
  if (typeof val === 'number') return fmt(val);
  if (val.kind === 'vector') {
    return `[${val.data.map(fmt).join(', ')}]`;
  }
  if (val.kind === 'matrix') {
    return val.data.map((row) => `[${row.map(fmt).join('  ')}]`).join('\n');
  }
  return String(val);
}

/**
 * Expression evaluator for Matrix & Vector mode.
 * Supports: MatA, MatB, MatC, VctA, VctB, VctC, MatAns, VctAns,
 * Det(...), Trn(...), Abs(...), Angle(VctA, VctB),
 * postfix ⁻¹, ², ³, infix +, -, *, ×, · (dot), × (cross for vectors).
 */
export function evaluateMatrixVectorExpr(expr, store, angleMode = 'DEG') {
  const s = String(expr || '').trim();
  if (!s) throw new Error('Syntax ERROR');

  // Tokenize matrix/vector expression
  const tokens = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(s[i + 1] || ''))) {
      let num = '';
      while (i < s.length && /[0-9.]/.test(s[i])) num += s[i++];
      const val = Number(num);
      if (Number.isNaN(val)) throw new Error('Syntax ERROR');
      tokens.push({ type: 'NUM', value: val });
      continue;
    }
    if (s.startsWith('⁻¹', i)) { tokens.push({ type: 'POST', value: 'INV' }); i += 2; continue; }
    if (ch === '²') { tokens.push({ type: 'POST', value: 'SQ' }); i++; continue; }
    if (ch === '³') { tokens.push({ type: 'POST', value: 'CUBE' }); i++; continue; }
    if (ch === '·') { tokens.push({ type: 'OP', value: 'DOT' }); i++; continue; }
    if (ch === '×' || ch === '*') { tokens.push({ type: 'OP', value: 'MUL' }); i++; continue; }
    if (ch === '÷' || ch === '/') { tokens.push({ type: 'OP', value: 'DIV' }); i++; continue; }
    if (ch === '+') { tokens.push({ type: 'OP', value: '+' }); i++; continue; }
    if (ch === '-' || ch === '−') { tokens.push({ type: 'OP', value: '-' }); i++; continue; }
    if (ch === '(') { tokens.push({ type: 'LP' }); i++; continue; }
    if (ch === ')') { tokens.push({ type: 'RP' }); i++; continue; }
    if (ch === ',') { tokens.push({ type: 'COMMA' }); i++; continue; }
    if (/[a-zA-Z]/.test(ch)) {
      let id = '';
      while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) id += s[i++];
      tokens.push({ type: 'ID', value: id });
      continue;
    }
    throw new Error('Syntax ERROR');
  }

  let pos = 0;
  const peek = () => tokens[pos] || null;
  const consume = () => tokens[pos++];

  function parseAdd() {
    let left = parseMul();
    while (peek() && peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseMul();
      const sign = op === '+' ? 1 : -1;
      if (left.kind === 'matrix' && right.kind === 'matrix') left = addMatrix(left, right, sign);
      else if (left.kind === 'vector' && right.kind === 'vector') left = addVector(left, right, sign);
      else if (typeof left === 'number' && typeof right === 'number') left = left + sign * right;
      else throw new Error('Dimension ERROR');
    }
    return left;
  }

  function applyMul(left, right) {
    if (typeof left === 'number' && typeof right === 'number') return left * right;
    if (typeof left === 'number' && right.kind === 'matrix') return scaleMatrix(right, left);
    if (left.kind === 'matrix' && typeof right === 'number') return scaleMatrix(left, right);
    if (typeof left === 'number' && right.kind === 'vector') return scaleVector(right, left);
    if (left.kind === 'vector' && typeof right === 'number') return scaleVector(left, right);
    if (left.kind === 'matrix' && right.kind === 'matrix') return mulMatrix(left, right);
    if (left.kind === 'vector' && right.kind === 'vector') return crossVector(left, right);
    throw new Error('Dimension ERROR');
  }

  function parseMul() {
    let left = parseUnary();
    while (peek()) {
      const tok = peek();
      if (tok.type === 'OP' && (tok.value === 'MUL' || tok.value === 'DOT' || tok.value === 'DIV')) {
        const op = consume().value;
        const right = parseUnary();
        if (op === 'DOT') {
          if (left.kind === 'vector' && right.kind === 'vector') left = dotVector(left, right);
          else throw new Error('Dimension ERROR');
        } else if (op === 'DIV') {
          if (typeof right !== 'number' || right === 0) throw new Error('Math ERROR');
          if (typeof left === 'number') left = left / right;
          else if (left.kind === 'matrix') left = scaleMatrix(left, 1 / right);
          else if (left.kind === 'vector') left = scaleVector(left, 1 / right);
        } else {
          left = applyMul(left, right);
        }
      } else if (tok.type === 'ID' || tok.type === 'LP') {
        const right = parseUnary();
        left = applyMul(left, right);
      } else {
        break;
      }
    }
    return left;
  }

  function parseUnary() {
    if (peek() && peek().type === 'OP' && (peek().value === '-' || peek().value === '+')) {
      const op = consume().value;
      const v = parseUnary();
      if (op === '+') return v;
      if (typeof v === 'number') return -v;
      if (v.kind === 'matrix') return scaleMatrix(v, -1);
      if (v.kind === 'vector') return scaleVector(v, -1);
    }
    return parsePost();
  }

  function parsePost() {
    let val = parsePrim();
    while (peek() && peek().type === 'POST') {
      const op = consume().value;
      if (op === 'INV') {
        if (typeof val === 'number') {
          if (val === 0) throw new Error('Math ERROR');
          val = 1 / val;
        } else if (val.kind === 'matrix') {
          val = inverseMatrix(val);
        } else {
          throw new Error('Math ERROR');
        }
      } else if (op === 'SQ') {
        if (typeof val === 'number') val = val * val;
        else if (val.kind === 'matrix') val = mulMatrix(val, val);
        else throw new Error('Math ERROR');
      } else if (op === 'CUBE') {
        if (typeof val === 'number') val = val * val * val;
        else if (val.kind === 'matrix') val = mulMatrix(mulMatrix(val, val), val);
        else throw new Error('Math ERROR');
      }
    }
    return val;
  }

  function parsePrim() {
    const tok = peek();
    if (!tok) throw new Error('Syntax ERROR');
    if (tok.type === 'NUM') {
      consume();
      return tok.value;
    }
    if (tok.type === 'LP') {
      consume();
      const val = parseAdd();
      if (peek() && peek().type === 'RP') consume();
      return val;
    }
    if (tok.type === 'ID') {
      consume();
      const id = tok.value;
      const lower = id.toLowerCase();
      if (['det', 'trn', 'abs', 'unit', 'angle'].includes(lower)) {
        if (!peek() || peek().type !== 'LP') throw new Error('Syntax ERROR');
        consume();
        const arg1 = parseAdd();
        let arg2 = null;
        if (peek() && peek().type === 'COMMA') {
          consume();
          arg2 = parseAdd();
        }
        if (peek() && peek().type === 'RP') consume();
        if (lower === 'det') {
          if (arg1.kind !== 'matrix') throw new Error('Syntax ERROR');
          return determinant(arg1);
        }
        if (lower === 'trn') {
          if (arg1.kind !== 'matrix') throw new Error('Syntax ERROR');
          return transposeMatrix(arg1);
        }
        if (lower === 'abs') {
          if (arg1.kind === 'vector') return magVector(arg1);
          if (typeof arg1 === 'number') return Math.abs(arg1);
          throw new Error('Syntax ERROR');
        }
        if (lower === 'unit') {
          if (arg1.kind !== 'vector') throw new Error('Syntax ERROR');
          const m = magVector(arg1);
          if (m === 0) throw new Error('Math ERROR');
          return scaleVector(arg1, 1 / m);
        }
        if (lower === 'angle') {
          if (!arg2 || arg1.kind !== 'vector' || arg2.kind !== 'vector') throw new Error('Syntax ERROR');
          return angleBetweenVectors(arg1, arg2, angleMode);
        }
      }

      if (store.matrices && store.matrices[id]) return cloneMatrix(store.matrices[id]);
      if (store.vectors && store.vectors[id]) return { ...store.vectors[id], data: [...store.vectors[id].data] };
      if (id === 'MatAns' && store.matAns) return cloneMatrix(store.matAns);
      if (id === 'VctAns' && store.vctAns) return { ...store.vctAns, data: [...store.vctAns.data] };
      throw new Error(`Unknown symbol: ${id}`);
    }
    throw new Error('Syntax ERROR');
  }

  const result = parseAdd();
  if (pos < tokens.length) throw new Error('Syntax ERROR');
  return result;
}
