/**
 * Expression Tokenizer, Parser & Multi-Mode Evaluator (COMP, CMPLX, f(x)).
 * Supports natural math syntax, implicit multiplication, DMS, combinatorics,
 * angle modes (DEG / RAD / GRAD), exact symbolic propagation (S<=>D), and Complex numbers.
 */
import {
  makeRational,
  makePiFrac,
  addExact,
  subExact,
  mulExact,
  divExact,
  negExact,
  powExact,
  sqrtExact,
  exactTrigDeg,
  exactInvTrig,
  exactToNumber,
  formatExact,
  formatDecimal,
  recognizeExact,
} from './exact.js';
import { Complex, angleToRad, radToAngle } from './complex.js';

function factorial(n) {
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) {
    throw new Error('Math ERROR');
  }
  if (n > 170) throw new Error('Math ERROR');
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

function nPr(n, r) {
  if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n || n > 170) {
    throw new Error('Math ERROR');
  }
  let res = 1;
  for (let i = 0; i < r; i++) res *= n - i;
  return res;
}

function nCr(n, r) {
  if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n || n > 170) {
    throw new Error('Math ERROR');
  }
  r = Math.min(r, n - r);
  let res = 1;
  for (let i = 1; i <= r; i++) {
    res = (res * (n - r + i)) / i;
  }
  return Math.round(res);
}

/**
 * Tokenize an input expression string.
 */
export function tokenize(input) {
  const tokens = [];
  let i = 0;
  const s = String(input || '').trim();

  // Check for trailing CMPLX conversion suffix: ▶r∠θ or ▶a+bi
  let cmplxFormatHint = null;
  let expr = s;
  if (expr.endsWith('▶r∠θ')) {
    cmplxFormatHint = 'POLAR';
    expr = expr.slice(0, -'▶r∠θ'.length).trim();
  } else if (expr.endsWith('▶a+bi')) {
    cmplxFormatHint = 'RECT';
    expr = expr.slice(0, -'▶a+bi'.length).trim();
  }

  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Scientific notation or numeric literal
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(expr[i + 1] || ''))) {
      let numStr = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        numStr += expr[i++];
      }
      // Check for E / e scientific notation like 1.5e-4 or 2E8 (only if followed by digits or +/- digits)
      if (
        (expr[i] === 'e' || expr[i] === 'E') &&
        (/[0-9]/.test(expr[i + 1] || '') ||
          ((expr[i + 1] === '+' || expr[i + 1] === '-') && /[0-9]/.test(expr[i + 2] || '')))
      ) {
        numStr += expr[i++];
        if (expr[i] === '+' || expr[i] === '-') numStr += expr[i++];
        while (i < expr.length && /[0-9]/.test(expr[i])) {
          numStr += expr[i++];
        }
      }
      const val = Number(numStr);
      if (Number.isNaN(val)) throw new Error('Syntax ERROR');
      tokens.push({ type: 'NUMBER', value: val, raw: numStr });
      continue;
    }

    // Multi-char special symbols
    if (expr.startsWith('³√', i)) {
      tokens.push({ type: 'IDENT', value: 'cbrt' });
      i += 2;
      continue;
    }
    if (expr.startsWith('ⁿ√', i) || expr.startsWith('x√', i)) {
      tokens.push({ type: 'OP', value: 'NROOT' });
      i += 2;
      continue;
    }
    if (expr.startsWith('⁻¹', i)) {
      tokens.push({ type: 'POSTFIX', value: 'INV' });
      i += 2;
      continue;
    }
    if (expr.startsWith('×10^', i)) {
      tokens.push({ type: 'OP', value: 'EXP10' });
      i += 4;
      continue;
    }

    // Single-char special tokens
    if (ch === '√') {
      tokens.push({ type: 'IDENT', value: 'sqrt' });
      i++;
      continue;
    }
    if (ch === '²') {
      tokens.push({ type: 'POSTFIX', value: 'SQ' });
      i++;
      continue;
    }
    if (ch === '³') {
      tokens.push({ type: 'POSTFIX', value: 'CUBE' });
      i++;
      continue;
    }
    if (ch === '!') {
      tokens.push({ type: 'POSTFIX', value: 'FACT' });
      i++;
      continue;
    }
    if (ch === '%') {
      tokens.push({ type: 'POSTFIX', value: 'PCT' });
      i++;
      continue;
    }
    if (ch === '°') {
      tokens.push({ type: 'DMS', value: 'DEG' });
      i++;
      continue;
    }
    if (ch === "'") {
      tokens.push({ type: 'DMS', value: 'MIN' });
      i++;
      continue;
    }
    if (ch === '"') {
      tokens.push({ type: 'DMS', value: 'SEC' });
      i++;
      continue;
    }
    if (ch === 'π') {
      tokens.push({ type: 'IDENT', value: 'pi' });
      i++;
      continue;
    }
    if (ch === '∠') {
      tokens.push({ type: 'OP', value: '∠' });
      i++;
      continue;
    }
    if (ch === '×' || ch === '*') {
      tokens.push({ type: 'OP', value: '*' });
      i++;
      continue;
    }
    if (ch === '÷' || ch === '/') {
      tokens.push({ type: 'OP', value: '/' });
      i++;
      continue;
    }
    if (ch === '−' || ch === '-') {
      tokens.push({ type: 'OP', value: '-' });
      i++;
      continue;
    }
    if (ch === '+') {
      tokens.push({ type: 'OP', value: '+' });
      i++;
      continue;
    }
    if (ch === '^') {
      tokens.push({ type: 'OP', value: '^' });
      i++;
      continue;
    }
    if (ch === '(' || ch === '[') {
      tokens.push({ type: 'LPAREN', value: '(' });
      i++;
      continue;
    }
    if (ch === ')' || ch === ']') {
      tokens.push({ type: 'RPAREN', value: ')' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'COMMA', value: ',' });
      i++;
      continue;
    }
    if (ch === '|') {
      tokens.push({ type: 'BAR', value: '|' });
      i++;
      continue;
    }

    // Identifiers (functions, constants, variables, nPr/nCr)
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < expr.length && /[a-zA-Z0-9_#]/.test(expr[i])) {
        id += expr[i++];
      }
      // Check for inverse trig notation like sin⁻¹
      if (expr.startsWith('⁻¹', i)) {
        id += '⁻¹';
        i += 2;
      }
      if (id === 'nPr' || id === 'nCr') {
        tokens.push({ type: 'OP', value: id });
      } else {
        tokens.push({ type: 'IDENT', value: id });
      }
      continue;
    }

    throw new Error('Syntax ERROR');
  }

  return { tokens, cmplxFormatHint };
}

const FUNCTIONS = new Set([
  'sin', 'cos', 'tan',
  'asin', 'acos', 'atan', 'sin⁻¹', 'cos⁻¹', 'tan⁻¹',
  'sinh', 'cosh', 'tanh',
  'asinh', 'acosh', 'atanh', 'sinh⁻¹', 'cosh⁻¹', 'tanh⁻¹',
  'log', 'log10', 'ln', 'exp', 'sqrt', 'cbrt', 'abs', 'round',
  'Arg', 'Conjg', 'Re', 'Im', 'Pol', 'Rec', 'RanInt#', 'root', 'logBase',
]);

const CONSTANTS_AND_VARS = new Set([
  'pi', 'e', 'i', 'Ans', 'ans', 'Ran#',
  'A', 'B', 'C', 'D', 'E', 'F', 'X', 'Y', 'M', 'x', 'y',
]);

/**
 * Recursive-descent parser returning an AST.
 */
export function parseTokens(tokens) {
  let pos = 0;

  const peek = () => tokens[pos] || null;
  const consume = () => tokens[pos++];

  function canStartImplicitMul(tok) {
    if (!tok) return false;
    return tok.type === 'NUMBER' || tok.type === 'LPAREN' || tok.type === 'IDENT';
  }

  function endsOperand(tok) {
    if (!tok) return false;
    return (
      tok.type === 'NUMBER' ||
      tok.type === 'RPAREN' ||
      tok.type === 'POSTFIX' ||
      (tok.type === 'IDENT' && !FUNCTIONS.has(tok.value))
    );
  }

  function parseExpr() {
    return parseAddSub();
  }

  function parseAddSub() {
    let left = parseMulDiv();
    while (peek() && peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseMulDiv();
      left = { type: 'BINOP', op, left, right };
    }
    return left;
  }

  function parseMulDiv() {
    let left = parsePolarComb();
    while (true) {
      const tok = peek();
      if (tok && tok.type === 'OP' && (tok.value === '*' || tok.value === '/' || tok.value === 'EXP10')) {
        const op = consume().value;
        const right = parsePolarComb();
        left = { type: 'BINOP', op, left, right };
      } else if (tok && canStartImplicitMul(tok)) {
        // Implicit multiplication (e.g. 2pi, 2(3), 3sin(x), (a)(b))
        // Careful: don't bind if previous wasn't an operand — guaranteed because parsePolarComb returned a valid expr
        const right = parsePolarComb();
        left = { type: 'BINOP', op: '*', left, right, implicit: true };
      } else {
        break;
      }
    }
    return left;
  }

  function parsePolarComb() {
    let left = parseUnary();
    while (peek() && peek().type === 'OP' && (peek().value === 'nPr' || peek().value === 'nCr' || peek().value === '∠')) {
      const op = consume().value;
      const right = parseUnary();
      left = { type: 'BINOP', op, left, right };
    }
    return left;
  }

  function parseUnary() {
    const tok = peek();
    if (tok && tok.type === 'OP' && (tok.value === '+' || tok.value === '-')) {
      consume();
      const arg = parseUnary();
      return tok.value === '-' ? { type: 'NEG', arg } : arg;
    }
    return parsePower();
  }

  function parsePower() {
    let left = parsePostfix();
    const tok = peek();
    if (tok && tok.type === 'OP' && (tok.value === '^' || tok.value === 'NROOT')) {
      const op = consume().value;
      const right = parseUnary(); // right-associative, allows 2^-3
      return { type: 'BINOP', op, left, right };
    }
    return left;
  }

  function parsePostfix() {
    let node = parsePrimary();
    while (peek()) {
      const tok = peek();
      if (tok.type === 'POSTFIX') {
        consume();
        node = { type: 'POSTFIX', op: tok.value, arg: node };
      } else if (tok.type === 'DMS' && tok.value === 'DEG') {
        // DMS pattern: d° [m' [s"]]
        consume();
        let minNode = { type: 'NUMBER', value: 0, raw: '0' };
        let secNode = { type: 'NUMBER', value: 0, raw: '0' };
        if (peek() && (peek().type === 'NUMBER' || peek().type === 'LPAREN')) {
          minNode = parsePrimary();
          if (peek() && peek().type === 'DMS' && peek().value === 'MIN') consume();
          if (peek() && (peek().type === 'NUMBER' || peek().type === 'LPAREN')) {
            secNode = parsePrimary();
            if (peek() && peek().type === 'DMS' && peek().value === 'SEC') consume();
          }
        }
        node = { type: 'DMS', deg: node, min: minNode, sec: secNode };
      } else {
        break;
      }
    }
    return node;
  }

  function parsePrimary() {
    const tok = peek();
    if (!tok) throw new Error('Syntax ERROR');

    if (tok.type === 'NUMBER') {
      consume();
      return { type: 'NUMBER', value: tok.value, raw: tok.raw };
    }

    if (tok.type === 'LPAREN') {
      consume();
      const expr = parseExpr();
      if (!peek() || peek().type !== 'RPAREN') {
        // Auto-close unmatched parentheses at EOF just like ClassWiz!
        if (!peek()) return expr;
        throw new Error('Syntax ERROR');
      }
      consume();
      return expr;
    }

    if (tok.type === 'IDENT') {
      consume();
      const name = tok.value;

      // Function call
      if (FUNCTIONS.has(name)) {
        if (peek() && peek().type === 'LPAREN') {
          consume();
          const args = [];
          if (!peek() || peek().type !== 'RPAREN') {
            args.push(parseExpr());
            while (peek() && peek().type === 'COMMA') {
              consume();
              args.push(parseExpr());
            }
          }
          if (peek() && peek().type === 'RPAREN') consume();
          else if (peek()) throw new Error('Syntax ERROR');
          return { type: 'CALL', name, args };
        }
        // ClassWiz allows unary functions without parens like "sin 30" or "√2" or "√(2)"
        const arg = parseUnary();
        return { type: 'CALL', name, args: [arg] };
      }

      if (CONSTANTS_AND_VARS.has(name)) {
        return { type: 'VAR', name };
      }

      // Support single-letter or multi-letter variable fallback
      return { type: 'VAR', name };
    }

    throw new Error('Syntax ERROR');
  }

  if (tokens.length === 0) throw new Error('Syntax ERROR');
  const ast = parseExpr();
  if (pos < tokens.length) throw new Error('Syntax ERROR');
  return ast;
}

function rawDecimalToExact(raw, val) {
  if (!raw || /[eE]/.test(raw)) return null;
  if (!raw.includes('.')) {
    if (Number.isSafeInteger(val) && Math.abs(val) <= 1e9) {
      return makeRational(val, 1);
    }
    return null;
  }
  const parts = raw.split('.');
  if (parts[1].length > 6) return null;
  const den = Math.pow(10, parts[1].length);
  const num = Math.round(val * den);
  if (!Number.isSafeInteger(num)) return null;
  return makeRational(num, den);
}

/**
 * Evaluate AST in COMP / Real mode with exact symbolic propagation.
 */
export function evalRealAST(node, ctx = {}) {
  const angleMode = ctx.angleMode || 'DEG';
  const vars = ctx.vars || {};

  switch (node.type) {
    case 'NUMBER': {
      return { value: node.value, exact: rawDecimalToExact(node.raw, node.value) };
    }

    case 'VAR': {
      const name = node.name;
      if (name === 'pi') return { value: Math.PI, exact: makePiFrac(1, 1) };
      if (name === 'e') return { value: Math.E, exact: null };
      if (name === 'Ran#') return { value: Number(Math.random().toFixed(3)), exact: null };
      if (name === 'Ans' || name === 'ans') {
        const v = vars.Ans ?? 0;
        if (v instanceof Complex) {
          if (Math.abs(v.im) > 1e-12) throw new Error('Math ERROR');
          return { value: v.re, exact: recognizeExact(v.re) };
        }
        return { value: Number(v), exact: vars._AnsExact || null };
      }
      if (name === 'x' && Object.prototype.hasOwnProperty.call(vars, 'x')) {
        const v = Number(vars.x);
        return { value: v, exact: Number.isInteger(v) ? makeRational(v, 1) : null };
      }
      const upper = name.toUpperCase();
      if (Object.prototype.hasOwnProperty.call(vars, upper)) {
        const v = vars[upper];
        if (v instanceof Complex) {
          if (Math.abs(v.im) > 1e-12) throw new Error('Math ERROR');
          return { value: v.re, exact: null };
        }
        return { value: Number(v), exact: Number.isInteger(Number(v)) ? makeRational(Number(v), 1) : null };
      }
      if (name === 'i') throw new Error('Syntax ERROR');
      return { value: 0, exact: makeRational(0, 1) };
    }

    case 'NEG': {
      const a = evalRealAST(node.arg, ctx);
      return { value: -a.value, exact: negExact(a.exact) };
    }

    case 'DMS': {
      const d = evalRealAST(node.deg, ctx).value;
      const m = evalRealAST(node.min, ctx).value;
      const s = evalRealAST(node.sec, ctx).value;
      const sign = d < 0 ? -1 : 1;
      const res = sign * (Math.abs(d) + m / 60 + s / 3600);
      return { value: res, exact: null };
    }

    case 'POSTFIX': {
      const a = evalRealAST(node.arg, ctx);
      if (node.op === 'SQ') {
        return { value: a.value * a.value, exact: mulExact(a.exact, a.exact) };
      }
      if (node.op === 'CUBE') {
        return { value: a.value * a.value * a.value, exact: powExact(a.exact, 3) };
      }
      if (node.op === 'INV') {
        if (Math.abs(a.value) === 0) throw new Error('Math ERROR');
        return { value: 1 / a.value, exact: divExact(makeRational(1, 1), a.exact) };
      }
      if (node.op === 'FACT') {
        const v = factorial(a.value);
        return { value: v, exact: Number.isSafeInteger(v) ? makeRational(v, 1) : null };
      }
      if (node.op === 'PCT') {
        return { value: a.value / 100, exact: divExact(a.exact, makeRational(100, 1)) };
      }
      throw new Error('Syntax ERROR');
    }

    case 'BINOP': {
      const l = evalRealAST(node.left, ctx);
      const r = evalRealAST(node.right, ctx);
      switch (node.op) {
        case '+': return { value: l.value + r.value, exact: addExact(l.exact, r.exact) };
        case '-': return { value: l.value - r.value, exact: subExact(l.exact, r.exact) };
        case '*': return { value: l.value * r.value, exact: mulExact(l.exact, r.exact) };
        case '/': {
          if (r.value === 0) throw new Error('Math ERROR');
          return { value: l.value / r.value, exact: divExact(l.exact, r.exact) };
        }
        case 'EXP10': {
          const val = l.value * Math.pow(10, r.value);
          let ex = null;
          if (l.exact && Number.isInteger(r.value) && Math.abs(r.value) <= 6) {
            ex = r.value >= 0
              ? mulExact(l.exact, makeRational(Math.pow(10, r.value), 1))
              : divExact(l.exact, makeRational(Math.pow(10, -r.value), 1));
          }
          return { value: val, exact: ex };
        }
        case '^': {
          if (l.value === 0 && r.value < 0) throw new Error('Math ERROR');
          if (l.value < 0 && !Number.isInteger(r.value)) throw new Error('Math ERROR');
          const val = Math.pow(l.value, r.value);
          if (!Number.isFinite(val)) throw new Error('Math ERROR');
          const ex = Number.isInteger(r.value) ? powExact(l.exact, r.value) : null;
          return { value: val, exact: ex };
        }
        case 'NROOT': {
          const n = l.value;
          const x = r.value;
          if (n === 0) throw new Error('Math ERROR');
          if (x < 0 && Number.isInteger(n) && Math.abs(n) % 2 === 1) {
            return { value: -Math.pow(-x, 1 / n), exact: null };
          }
          if (x < 0) throw new Error('Math ERROR');
          return { value: Math.pow(x, 1 / n), exact: null };
        }
        case 'nPr': {
          const v = nPr(l.value, r.value);
          return { value: v, exact: Number.isSafeInteger(v) ? makeRational(v, 1) : null };
        }
        case 'nCr': {
          const v = nCr(l.value, r.value);
          return { value: v, exact: Number.isSafeInteger(v) ? makeRational(v, 1) : null };
        }
        default:
          throw new Error('Syntax ERROR');
      }
    }

    case 'CALL': {
      const args = node.args.map((a) => evalRealAST(a, ctx));
      const x = args[0]?.value;
      const ex0 = args[0]?.exact;

      switch (node.name) {
        case 'sin': {
          const rad = angleToRad(x, angleMode);
          const deg = (rad * 180) / Math.PI;
          const ex = exactTrigDeg('sin', deg);
          const val = ex ? exactToNumber(ex) : Math.sin(rad);
          return { value: Math.abs(val) < 1e-15 ? 0 : val, exact: ex };
        }
        case 'cos': {
          const rad = angleToRad(x, angleMode);
          const deg = (rad * 180) / Math.PI;
          const ex = exactTrigDeg('cos', deg);
          const val = ex ? exactToNumber(ex) : Math.cos(rad);
          return { value: Math.abs(val) < 1e-15 ? 0 : val, exact: ex };
        }
        case 'tan': {
          const rad = angleToRad(x, angleMode);
          const deg = (rad * 180) / Math.PI;
          const mod180 = ((deg % 180) + 180) % 180;
          if (Math.abs(mod180 - 90) < 1e-11) throw new Error('Math ERROR');
          const ex = exactTrigDeg('tan', deg);
          const val = ex ? exactToNumber(ex) : Math.tan(rad);
          return { value: Math.abs(val) < 1e-15 ? 0 : val, exact: ex };
        }
        case 'asin':
        case 'sin⁻¹': {
          if (x < -1 || x > 1) throw new Error('Math ERROR');
          const rad = Math.asin(x);
          return { value: radToAngle(rad, angleMode), exact: exactInvTrig('asin', x, angleMode) };
        }
        case 'acos':
        case 'cos⁻¹': {
          if (x < -1 || x > 1) throw new Error('Math ERROR');
          const rad = Math.acos(x);
          return { value: radToAngle(rad, angleMode), exact: exactInvTrig('acos', x, angleMode) };
        }
        case 'atan':
        case 'tan⁻¹': {
          const rad = Math.atan(x);
          return { value: radToAngle(rad, angleMode), exact: exactInvTrig('atan', x, angleMode) };
        }
        case 'sinh': return { value: Math.sinh(x), exact: x === 0 ? makeRational(0, 1) : null };
        case 'cosh': return { value: Math.cosh(x), exact: x === 0 ? makeRational(1, 1) : null };
        case 'tanh': return { value: Math.tanh(x), exact: x === 0 ? makeRational(0, 1) : null };
        case 'asinh':
        case 'sinh⁻¹': return { value: Math.asinh(x), exact: x === 0 ? makeRational(0, 1) : null };
        case 'acosh':
        case 'cosh⁻¹': {
          if (x < 1) throw new Error('Math ERROR');
          return { value: Math.acosh(x), exact: x === 1 ? makeRational(0, 1) : null };
        }
        case 'atanh':
        case 'tanh⁻¹': {
          if (x <= -1 || x >= 1) throw new Error('Math ERROR');
          return { value: Math.atanh(x), exact: x === 0 ? makeRational(0, 1) : null };
        }
        case 'log':
        case 'log10': {
          if (args.length === 2) {
            const base = args[0].value;
            const valArg = args[1].value;
            if (base <= 0 || base === 1 || valArg <= 0) throw new Error('Math ERROR');
            return { value: Math.log(valArg) / Math.log(base), exact: null };
          }
          if (x <= 0) throw new Error('Math ERROR');
          const val = Math.log10(x);
          return { value: val, exact: Number.isInteger(val) ? makeRational(val, 1) : null };
        }
        case 'logBase': {
          if (args.length !== 2) throw new Error('Syntax ERROR');
          const base = args[0].value;
          const valArg = args[1].value;
          if (base <= 0 || base === 1 || valArg <= 0) throw new Error('Math ERROR');
          const val = Math.log(valArg) / Math.log(base);
          return { value: val, exact: Number.isInteger(val) ? makeRational(val, 1) : null };
        }
        case 'ln': {
          if (x <= 0) throw new Error('Math ERROR');
          return { value: Math.log(x), exact: x === 1 ? makeRational(0, 1) : null };
        }
        case 'exp': return { value: Math.exp(x), exact: x === 0 ? makeRational(1, 1) : null };
        case 'sqrt': {
          if (x < 0) throw new Error('Math ERROR');
          const val = Math.sqrt(x);
          return { value: val, exact: sqrtExact(ex0) };
        }
        case 'cbrt': {
          const val = Math.cbrt(x);
          return { value: val, exact: Number.isInteger(val) ? makeRational(val, 1) : null };
        }
        case 'root': {
          if (args.length !== 2) throw new Error('Syntax ERROR');
          const n = args[0].value;
          const v = args[1].value;
          if (n === 0 || (v < 0 && (!Number.isInteger(n) || Math.abs(n) % 2 === 0))) {
            throw new Error('Math ERROR');
          }
          const res = v < 0 ? -Math.pow(-v, 1 / n) : Math.pow(v, 1 / n);
          return { value: res, exact: null };
        }
        case 'abs': {
          return { value: Math.abs(x), exact: x < 0 ? negExact(ex0) : ex0 };
        }
        case 'round': {
          const v = Math.round(x);
          return { value: v, exact: Number.isSafeInteger(v) ? makeRational(v, 1) : null };
        }
        case 'RanInt#': {
          if (args.length !== 2) throw new Error('Syntax ERROR');
          const lo = Math.ceil(args[0].value);
          const hi = Math.floor(args[1].value);
          if (lo > hi) throw new Error('Math ERROR');
          const v = Math.floor(Math.random() * (hi - lo + 1)) + lo;
          return { value: v, exact: makeRational(v, 1) };
        }
        case 'Pol': {
          if (args.length !== 2) throw new Error('Syntax ERROR');
          const r = Math.hypot(args[0].value, args[1].value);
          return { value: r, exact: null };
        }
        case 'Rec': {
          if (args.length !== 2) throw new Error('Syntax ERROR');
          const rad = angleToRad(args[1].value, angleMode);
          return { value: args[0].value * Math.cos(rad), exact: null };
        }
        default:
          throw new Error('Syntax ERROR');
      }
    }

    default:
      throw new Error('Syntax ERROR');
  }
}

/**
 * Evaluate AST in CMPLX mode.
 */
export function evalComplexAST(node, ctx = {}) {
  const angleMode = ctx.angleMode || 'DEG';
  const vars = ctx.vars || {};

  switch (node.type) {
    case 'NUMBER':
      return new Complex(node.value, 0);

    case 'VAR': {
      const name = node.name;
      if (name === 'i') return new Complex(0, 1);
      if (name === 'pi') return new Complex(Math.PI, 0);
      if (name === 'e') return new Complex(Math.E, 0);
      if (name === 'Ans' || name === 'ans') {
        const v = vars.Ans ?? 0;
        return v instanceof Complex ? v : new Complex(Number(v), 0);
      }
      const upper = name.toUpperCase();
      if (Object.prototype.hasOwnProperty.call(vars, upper)) {
        const v = vars[upper];
        return v instanceof Complex ? v : new Complex(Number(v), 0);
      }
      return new Complex(0, 0);
    }

    case 'NEG':
      return evalComplexAST(node.arg, ctx).neg();

    case 'POSTFIX': {
      const z = evalComplexAST(node.arg, ctx);
      if (node.op === 'SQ') return z.mul(z);
      if (node.op === 'CUBE') return z.mul(z).mul(z);
      if (node.op === 'INV') return new Complex(1, 0).div(z);
      if (node.op === 'FACT') {
        if (Math.abs(z.im) > 1e-12) throw new Error('Math ERROR');
        return new Complex(factorial(z.re), 0);
      }
      if (node.op === 'PCT') return z.div(new Complex(100, 0));
      throw new Error('Syntax ERROR');
    }

    case 'BINOP': {
      const l = evalComplexAST(node.left, ctx);
      const r = evalComplexAST(node.right, ctx);
      switch (node.op) {
        case '+': return l.add(r);
        case '-': return l.sub(r);
        case '*': return l.mul(r);
        case '/': return l.div(r);
        case '^': return l.pow(r);
        case 'EXP10': {
          if (Math.abs(r.im) > 1e-12) throw new Error('Math ERROR');
          return l.mul(new Complex(Math.pow(10, r.re), 0));
        }
        case '∠': {
          if (Math.abs(l.im) > 1e-12 || Math.abs(r.im) > 1e-12) throw new Error('Math ERROR');
          return Complex.fromPolar(l.re, r.re, angleMode);
        }
        default:
          throw new Error('Math ERROR');
      }
    }

    case 'CALL': {
      const args = node.args.map((a) => evalComplexAST(a, ctx));
      const z = args[0];
      switch (node.name) {
        case 'Arg': return new Complex(z.arg(angleMode), 0);
        case 'Conjg': return z.conj();
        case 'Re': return new Complex(z.re, 0);
        case 'Im': return new Complex(z.im, 0);
        case 'abs': return new Complex(z.abs(), 0);
        case 'sqrt': return z.sqrt();
        case 'exp': return z.exp();
        case 'ln': return z.ln();
        case 'log':
        case 'log10': return z.ln().div(new Complex(Math.LN10, 0));
        case 'sin': {
          // Respect angle mode for real argument; standard complex radian extension
          if (Math.abs(z.im) < 1e-12) return new Complex(Math.sin(angleToRad(z.re, angleMode)), 0);
          return z.sin();
        }
        case 'cos': {
          if (Math.abs(z.im) < 1e-12) return new Complex(Math.cos(angleToRad(z.re, angleMode)), 0);
          return z.cos();
        }
        case 'tan': {
          if (Math.abs(z.im) < 1e-12) return new Complex(Math.tan(angleToRad(z.re, angleMode)), 0);
          return z.tan();
        }
        case 'sinh': return z.sinh();
        case 'cosh': return z.cosh();
        case 'tanh': return z.tanh();
        default:
          throw new Error('Math ERROR');
      }
    }

    default:
      throw new Error('Syntax ERROR');
  }
}

/**
 * High-level evaluate function for COMP or CMPLX mode.
 */
export function evaluateExpression(expr, { mode = 'COMP', angleMode = 'DEG', vars = {}, preferExact = true } = {}) {
  const { tokens, cmplxFormatHint } = tokenize(expr);
  const ast = parseTokens(tokens);

  if (mode === 'CMPLX') {
    const z = evalComplexAST(ast, { angleMode, vars });
    const isPolar = cmplxFormatHint === 'POLAR';
    const rectStr = z.formatRect({ exact: preferExact });
    const polarStr = z.formatPolar(angleMode, { exact: preferExact });
    return {
      mode: 'CMPLX',
      complex: z,
      value: z.im === 0 ? z.re : z,
      exactDisplay: isPolar ? z.formatPolar(angleMode, { exact: true }) : z.formatRect({ exact: true }),
      decimalDisplay: isPolar ? z.formatPolar(angleMode, { exact: false }) : z.formatRect({ exact: false }),
      rectDisplay: rectStr,
      polarDisplay: polarStr,
      formatHint: cmplxFormatHint,
    };
  }

  const res = evalRealAST(ast, { angleMode, vars });
  if (!Number.isFinite(res.value)) throw new Error('Math ERROR');

  // If symbolic propagation didn't yield an exact form, check if it's a clean integer/simple rational
  let exactObj = res.exact;
  if (!exactObj) {
    exactObj = recognizeExact(res.value);
  }
  const exactStr = exactObj ? formatExact(exactObj) : null;
  const decimalStr = formatDecimal(res.value);

  return {
    mode: 'COMP',
    value: res.value,
    exact: exactObj,
    exactDisplay: exactStr || decimalStr,
    decimalDisplay: decimalStr,
    hasExactDiff: Boolean(exactStr && exactStr !== decimalStr),
  };
}

/**
 * Compile an expression f(x) into a fast JavaScript evaluator for Calculus & Table modes.
 */
export function compileFunctionX(expr, angleMode = 'DEG', vars = {}) {
  const { tokens } = tokenize(expr);
  const ast = parseTokens(tokens);
  const ctx = { angleMode, vars: { ...vars } };
  return (x) => {
    ctx.vars.x = x;
    ctx.vars.X = x;
    const out = evalRealAST(ast, ctx);
    return out.value;
  };
}
