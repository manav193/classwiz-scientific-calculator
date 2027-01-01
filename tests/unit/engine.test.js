import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  gcd,
  simplifyRadicand,
  makeRational,
  makeSurdTerm,
  makePiFrac,
  addExact,
  subExact,
  mulExact,
  divExact,
  powExact,
  sqrtExact,
  floatToRational,
  recognizeExact,
  formatExact,
  formatDecimal,
  formatDMS,
  exactTrigDeg,
  exactInvTrig,
} from '../../src/engine/exact.js';
import { Complex, angleToRad, radToAngle } from '../../src/engine/complex.js';
import { evaluateExpression } from '../../src/engine/parser.js';
import {
  createMatrix,
  createVector,
  determinant,
  transposeMatrix,
  inverseMatrix,
  mulMatrix,
  dotVector,
  crossVector,
  magVector,
  angleBetweenVectors,
  evaluateMatrixVectorExpr,
  formatMatrixOrVector,
} from '../../src/engine/matrix.js';
import { solveQuadratic, solveCubic, solveLinearSystem } from '../../src/engine/solver.js';
import { integrateDefinite, differentiateAt, generateFunctionTable, sumSeries } from '../../src/engine/calculus.js';
import {
  evaluateBaseN,
  formatBaseN,
  CODATA_CONSTANTS,
  UNIT_CATEGORIES,
  convertUnit,
} from '../../src/engine/basen.js';

const approx = (actual, expected, eps = 1e-9) => {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `Expected ${actual} to be within ${eps} of ${expected}`
  );
};

describe('exact.js — Symbolic arithmetic & formatting', () => {
  it('computes gcd and simplifies radicands', () => {
    assert.equal(gcd(48, 18), 6);
    assert.equal(gcd(-24, 36), 12);
    assert.deepEqual(simplifyRadicand(72), { coeff: 6, rad: 2 });
    assert.deepEqual(simplifyRadicand(0), { coeff: 0, rad: 1 });
    assert.equal(simplifyRadicand(-4), null);
  });

  it('performs exact rational, surd, and binomial conjugate operations', () => {
    const half = makeRational(1, 2);
    const third = makeRational(1, 3);
    assert.equal(formatExact(addExact(half, third)), '5/6');
    assert.equal(formatExact(subExact(half, third)), '1/6');

    const root2 = makeSurdTerm(1, 1, 2);
    const root3 = makeSurdTerm(1, 1, 3);
    assert.equal(formatExact(divExact(makeRational(1, 1), root2)), '√2/2');

    // Rationalize binomial denominator: 1 / (√3 - √2) = √3 + √2
    const denom = subExact(root3, root2);
    const rationalized = divExact(makeRational(1, 1), denom);
    assert.equal(formatExact(rationalized), '√2+√3');

    assert.equal(formatExact(powExact(root2, 4)), '4');
    assert.equal(formatExact(sqrtExact(makeRational(1, 2))), '√2/2');
    assert.equal(formatExact(mulExact(makePiFrac(1, 6), makeRational(3, 1))), 'π/2');
  });

  it('recovers rationals, surds, and pi multiples from floats', () => {
    assert.deepEqual(floatToRational(0.375), { num: 3, den: 8 });
    assert.equal(formatExact(recognizeExact(Math.PI / 4)), 'π/4');
    assert.equal(formatExact(recognizeExact(Math.SQRT2 / 2)), '√2/2');
    assert.equal(formatDecimal(0.1 + 0.2), '0.3');
    assert.equal(formatDecimal(1e-6), '1×10^-6');
    assert.equal(formatDecimal(1.5e12), '1.5×10^12');
  });

  it('formats DMS accurately including second/minute carry', () => {
    assert.equal(formatDMS(12.5), `12°30'0"`);
    assert.equal(formatDMS(-1.25), `-1°15'0"`);
    // 59.996 seconds rounds to 60.00 -> must carry to 1 minute
    assert.equal(formatDMS(1 + 59.996 / 3600), `1°1'0"`);
    assert.equal(formatDMS(59 / 60 + 59.996 / 3600), `1°0'0"`);
  });

  it('returns exact trig and inverse trig values in DEG/RAD/GRAD', () => {
    assert.equal(formatExact(exactTrigDeg('sin', 15)), '(√6-√2)/4');
    assert.equal(formatExact(exactTrigDeg('cos', 30)), '√3/2');
    assert.equal(formatExact(exactTrigDeg('tan', 60)), '√3');
    assert.equal(exactTrigDeg('tan', 90), null);

    assert.equal(formatExact(exactInvTrig('asin', 0.5, 'DEG')), '30');
    assert.equal(formatExact(exactInvTrig('asin', 0.5, 'RAD')), 'π/6');
    assert.equal(formatExact(exactInvTrig('asin', 0.5, 'GRAD')), '100/3');
    assert.equal(formatExact(exactInvTrig('acos', -0.5, 'DEG')), '120');
    assert.equal(formatExact(exactInvTrig('atan', 1, 'RAD')), 'π/4');
  });
});

describe('parser.js — COMP & CMPLX expression engine', () => {
  it('handles operator precedence, implicit multiplication, and postfix operators', () => {
    assert.equal(evaluateExpression('2+3*4').exactDisplay, '14');
    assert.equal(evaluateExpression('2^3^2').exactDisplay, '512');
    assert.equal(evaluateExpression('-2^2').exactDisplay, '-4');
    assert.equal(evaluateExpression('(-2)^2').exactDisplay, '4');
    assert.equal(evaluateExpression('2(3+4)').exactDisplay, '14');
    assert.equal(evaluateExpression('5!').exactDisplay, '120');
    assert.equal(evaluateExpression('0!').exactDisplay, '1');
    assert.equal(evaluateExpression('50%').exactDisplay, '1/2');
    assert.equal(evaluateExpression('4⁻¹').exactDisplay, '1/4');
    assert.equal(evaluateExpression('|-7| + 2 * |3 - 5|').exactDisplay, '11');
  });

  it('treats ×10^ scientific notation with tighter precedence than × and ÷', () => {
    assert.equal(evaluateExpression('6×10^6 ÷ 2×10^3').exactDisplay, '3000');
    assert.equal(evaluateExpression('1 ÷ 2×10^3').decimalDisplay, '0.0005');
    assert.equal(evaluateExpression('-2×10^3').exactDisplay, '-2000');
    assert.equal(evaluateExpression('2×10^-3').decimalDisplay, '0.002');
  });

  it('evaluates trig, inverse trig, hyperbolic, logs, roots, and combinatorics', () => {
    assert.equal(evaluateExpression('sin(45)', { angleMode: 'DEG' }).exactDisplay, '√2/2');
    assert.equal(evaluateExpression('sin(π/6)', { angleMode: 'RAD' }).exactDisplay, '1/2');
    assert.equal(evaluateExpression('sin(50)', { angleMode: 'GRAD' }).exactDisplay, '√2/2');
    assert.equal(evaluateExpression('sin30', { angleMode: 'DEG' }).exactDisplay, '1/2');
    assert.equal(evaluateExpression('sin⁻¹(√2/2 × √2)', { angleMode: 'DEG' }).exactDisplay, '90');
    assert.equal(evaluateExpression('cosh(0)').exactDisplay, '1');
    assert.equal(evaluateExpression('logBase(5, 125)').exactDisplay, '3');
    assert.equal(evaluateExpression('logBase(10, 1000)').exactDisplay, '3');
    assert.equal(evaluateExpression('log(2, 8)').exactDisplay, '3');
    assert.equal(evaluateExpression('3ⁿ√64').exactDisplay, '4');
    assert.equal(evaluateExpression('root(3, -27)').exactDisplay, '-3');
    assert.equal(evaluateExpression('5nCr2').exactDisplay, '10');
    assert.equal(evaluateExpression('5 nPr 2').exactDisplay, '20');
    assert.equal(evaluateExpression('1000 nCr 2').exactDisplay, '499500');
  });

  it('evaluates DMS, Pol, Rec, and variable storage', () => {
    approx(evaluateExpression(`12°30' + 1°15'`).value, 13.75);
    approx(evaluateExpression(`-0°30'`).value, -0.5);

    const vars = { X: 0, Y: 0 };
    const pol = evaluateExpression('Pol(3, 4)', { angleMode: 'DEG', vars });
    assert.equal(pol.value, 5);
    assert.match(pol.exactDisplay, /^r=5, θ=53\.13/);
    assert.equal(vars.X, 5);
    approx(vars.Y, (Math.atan2(4, 3) * 180) / Math.PI);

    const rec = evaluateExpression('Rec(10, 60)', { angleMode: 'DEG', vars });
    approx(rec.value, 5);
    approx(vars.X, 5);
    approx(vars.Y, 5 * Math.sqrt(3));
  });

  it('rejects invalid syntax, unknown identifiers, and math domain errors', () => {
    assert.throws(() => evaluateExpression('sni(30)'), /Syntax ERROR/);
    assert.throws(() => evaluateExpression('foo + 1'), /Syntax ERROR/);
    assert.throws(() => evaluateExpression('1/0'), /Math ERROR/);
    assert.throws(() => evaluateExpression('tan(90)', { angleMode: 'DEG' }), /Math ERROR/);
    assert.throws(() => evaluateExpression('tan(100)', { angleMode: 'GRAD' }), /Math ERROR/);
    assert.throws(() => evaluateExpression('sqrt(-1)'), /Math ERROR/);
    assert.throws(() => evaluateExpression('ln(0)'), /Math ERROR/);
    assert.throws(() => evaluateExpression('asin(2)'), /Math ERROR/);
    assert.throws(() => evaluateExpression('(-3)!'), /Math ERROR/);
  });

  it('evaluates CMPLX expressions accurately', () => {
    const r1 = evaluateExpression('(3+4i)▶r∠θ', { mode: 'CMPLX', angleMode: 'DEG' });
    assert.equal(r1.exactDisplay, '5∠53.13010235');

    const r2 = evaluateExpression('sqrt(-4)', { mode: 'CMPLX' });
    assert.equal(r2.exactDisplay, '2i');

    const r3 = evaluateExpression('exp(i*π)', { mode: 'CMPLX' });
    assert.equal(r3.exactDisplay, '-1');

    const r4 = evaluateExpression('2∠90', { mode: 'CMPLX', angleMode: 'DEG' });
    assert.equal(r4.exactDisplay, '2i');

    const r5 = evaluateExpression('Conjg(3+4i)', { mode: 'CMPLX' });
    assert.equal(r5.exactDisplay, '3 - 4i');

    const r6 = evaluateExpression('asin(0.5)', { mode: 'CMPLX', angleMode: 'DEG' });
    assert.equal(r6.exactDisplay, '30');

    assert.throws(() => evaluateExpression('tan(90)', { mode: 'CMPLX', angleMode: 'DEG' }), /Math ERROR/);
    assert.throws(() => evaluateExpression('unknownVar', { mode: 'CMPLX' }), /Syntax ERROR/);
  });
});

describe('complex.js — Complex arithmetic', () => {
  it('handles polar conversions and algebraic operations', () => {
    approx(angleToRad(180, 'DEG'), Math.PI);
    approx(radToAngle(Math.PI, 'GRAD'), 200);

    const a = new Complex(3, 4);
    const b = new Complex(1, -2);
    assert.equal(a.abs(), 5);
    assert.equal(a.mul(b).formatRect(), '11 - 2i');
    assert.equal(a.div(a).formatRect(), '1');
    assert.throws(() => a.div(new Complex(0, 0)), /Math ERROR/);
  });
});

describe('matrix.js — Matrix & Vector engine', () => {
  it('computes determinant, inverse, transpose, and products', () => {
    const matA = Object.assign(createMatrix(3, 3), {
      data: [[1, 2, 3], [0, 1, 4], [5, 6, 0]],
    });
    assert.equal(determinant(matA), 1);

    const invA = inverseMatrix(matA);
    const prod = mulMatrix(matA, invA);
    assert.deepEqual(prod.data, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]);

    const rect = Object.assign(createMatrix(2, 3), { data: [[1, 2, 3], [4, 5, 6]] });
    assert.deepEqual(transposeMatrix(rect).data, [[1, 4], [2, 5], [3, 6]]);

    const singular = Object.assign(createMatrix(2, 2), { data: [[1, 2], [2, 4]] });
    assert.throws(() => inverseMatrix(singular), /Singular/);
  });

  it('computes vector dot, cross, magnitude, angle, and matrix expressions', () => {
    const vctA = Object.assign(createVector(3), { data: [1, 2, 3] });
    const vctB = Object.assign(createVector(3), { data: [4, -5, 6] });
    assert.equal(dotVector(vctA, vctB), 12);
    assert.deepEqual(crossVector(vctA, vctB).data, [27, 6, -13]);
    approx(magVector(Object.assign(createVector(2), { data: [3, 4] })), 5);
    approx(
      angleBetweenVectors(
        Object.assign(createVector(2), { data: [1, 0] }),
        Object.assign(createVector(2), { data: [0, 1] }),
        'DEG'
      ),
      90
    );

    const store = {
      matrices: {
        MatA: Object.assign(createMatrix(2, 2), { data: [[1, 2], [3, 4]] }),
      },
      vectors: { VctA: vctA, VctB: vctB },
    };
    const scaled = evaluateMatrixVectorExpr('2MatA', store);
    assert.deepEqual(scaled.data, [[2, 4], [6, 8]]);
    assert.equal(formatMatrixOrVector(evaluateMatrixVectorExpr('Det(MatA)', store)), '-2');
    assert.throws(() => evaluateMatrixVectorExpr('1.2.3 * MatA', store), /Syntax ERROR/);
  });
});

describe('solver.js — Quadratic, Cubic, and Linear Systems', () => {
  it('solves quadratic equations including complex roots and large-b stability', () => {
    const q1 = solveQuadratic(1, -5, 6);
    assert.deepEqual(q1.roots.map((r) => r.re), [3, 2]);
    assert.deepEqual(q1.vertex, { x: 2.5, y: -0.25, extremum: 'Minimum' });

    const q2 = solveQuadratic(1, 0, 1);
    assert.equal(q2.roots[0].formatRect(), 'i');
    assert.equal(q2.roots[1].formatRect(), '-i');

    // Catastrophic cancellation test: x^2 + 1e8*x + 1 = 0 -> smaller root ~ -1e-8
    const q3 = solveQuadratic(1, 1e8, 1);
    approx(q3.roots[0].re, -1e-8, 1e-16);
    approx(q3.roots[1].re, -1e8, 1e-6);

    const qDeg = solveQuadratic(0, 0, 5);
    assert.equal(qDeg.message, 'No solution');
  });

  it('solves cubic equations across distinct, repeated, and complex root cases', () => {
    const c1 = solveCubic(1, -6, 11, -6);
    assert.deepEqual(c1.roots.map((r) => Math.round(r.re)), [3, 2, 1]);

    const c2 = solveCubic(1, -6, 12, -8); // (x - 2)^3
    c2.roots.forEach((r) => approx(r.re, 2, 1e-10));

    const c3 = solveCubic(1, 0, 0, -8); // x^3 - 8 = 0
    approx(c3.roots[0].re, 2);
    approx(c3.roots[1].re, -1);
    approx(Math.abs(c3.roots[1].im), Math.sqrt(3));
  });

  it('solves 2x2 and 3x3 linear systems including rank-deficient inconsistency', () => {
    const s1 = solveLinearSystem(
      [[2, 1, -1], [-3, -1, 2], [-2, 1, 2]],
      [8, -11, -3]
    );
    assert.equal(s1.status, 'unique');
    approx(s1.solution[0], 2);
    approx(s1.solution[1], 3);
    approx(s1.solution[2], -1);

    // Zero leading columns, inconsistent z = 1 and z = 2
    const sInc = solveLinearSystem(
      [[0, 0, 1], [0, 0, 1], [0, 0, 0]],
      [1, 2, 0]
    );
    assert.equal(sInc.status, 'no-solution');

    const sInf = solveLinearSystem(
      [[1, 2], [2, 4]],
      [3, 6]
    );
    assert.equal(sInf.status, 'infinite-solutions');
  });
});

describe('calculus.js — Quadrature, Differentiation, and Tables', () => {
  it('computes definite integrals accurately including large magnitudes and trig', () => {
    approx(integrateDefinite('x^2', 0, 3).value, 9, 1e-9);
    approx(integrateDefinite('x^2', 3, 0).value, -9, 1e-9);
    approx(integrateDefinite('sin(x)', 0, Math.PI, { angleMode: 'RAD' }).value, 2, 1e-9);
    // ∫_0^100 x^5 dx = 100^6 / 6
    const big = integrateDefinite('x^5', 0, 100).value;
    approx(big / (1e12 / 6), 1, 1e-9);
  });

  it('computes derivatives accurately including near domain boundaries', () => {
    approx(differentiateAt('x^3 + 2x', 2), 14, 1e-8);
    approx(differentiateAt('sin(x)', 0, { angleMode: 'RAD' }), 1, 1e-8);
    // Near domain boundary of ln(x) where 5-point stencil at h=1e-3 crosses x<=0
    approx(differentiateAt('ln(x)', 0.001), 1000, 1e-2);
  });

  it('generates function tables and flags singularities as ERROR', () => {
    const rows = generateFunctionTable('1/x', 'x^2', -1, 1, 1);
    assert.equal(rows.length, 3);
    assert.equal(rows[0].fx, -1);
    assert.equal(rows[1].fx, 'ERROR');
    assert.equal(rows[1].gx, 0);
    assert.equal(rows[2].fx, 1);
  });

  it('computes discrete series summations (Σ) and validates bounds', () => {
    const arith = sumSeries('x', 1, 10);
    assert.equal(arith.value, 55);
    assert.equal(arith.terms, 10);

    // Sum of squares: 1^2 + 2^2 + 3^2 + 4^2 + 5^2 = 55
    assert.equal(sumSeries('x^2', 1, 5).value, 55);

    // Negative to positive symmetric odd function cancels to 0
    assert.equal(sumSeries('x^3', -3, 3).value, 0);

    // Harmonic series H_4 = 25/12
    approx(sumSeries('1/x', 1, 4).value, 25 / 12, 1e-12);

    // Respects angleMode and user variables
    approx(sumSeries('A * sin(90 * x)', 1, 3, { angleMode: 'DEG', vars: { A: 2 } }).value, 0, 1e-12);
    approx(sumSeries('A * x', 1, 3, { vars: { A: 5 } }).value, 30, 1e-12);

    // Validation errors
    assert.throws(() => sumSeries('x', 1.5, 5), /Math ERROR/);
    assert.throws(() => sumSeries('x', 5, 1), /Math ERROR/);
    assert.throws(() => sumSeries('1/x', -1, 1), /Math ERROR/);
    assert.throws(() => sumSeries('x', 1, 200000), /Range ERROR/);
  });
});

describe('basen.js — Base-N, CODATA Constants, and Unit Conversions', () => {
  it('evaluates Base-N arithmetic, bitwise ops, and prefixes without HEX 0B clash', () => {
    const res = evaluateBaseN('FF AND 0F', 'HEX');
    assert.equal(res.DEC, '15');
    assert.equal(res.HEX, 'F');
    assert.equal(res.BIN, '1111');
    assert.equal(res.OCT, '17');

    // 0B1 in HEX must parse as 0x0B1 = 177, NOT binary 1
    assert.equal(evaluateBaseN('0B1', 'HEX').DEC, '177');
    assert.equal(evaluateBaseN('0XFF', 'DEC').DEC, '255');
    assert.equal(evaluateBaseN('0B1010', 'DEC').DEC, '10');
    assert.equal(evaluateBaseN('0O17', 'DEC').DEC, '15');
    assert.equal(formatBaseN(-1, 'HEX'), 'FFFFFFFF');
    assert.equal(evaluateBaseN('NOT 0', 'DEC').DEC, '-1');
    assert.throws(() => evaluateBaseN('10 / 0', 'DEC'), /Math ERROR/);
  });

  it('provides 44 valid CODATA constants and accurate unit conversions', () => {
    assert.equal(CODATA_CONSTANTS.length, 44);
    assert.equal(new Set(CODATA_CONSTANTS.map((c) => c.id)).size, 44);
    for (const c of CODATA_CONSTANTS) {
      assert.ok(Number.isFinite(c.value), `Constant ${c.symbol} value should be finite`);
    }

    assert.ok(Object.keys(UNIT_CATEGORIES).length >= 10);
    approx(convertUnit('Temperature', 100, 'C', 'F'), 212);
    approx(convertUnit('Temperature', 0, 'C', 'K'), 273.15);
    approx(convertUnit('Length', 1, 'mi', 'm'), 1609.344);
    approx(convertUnit('Pressure', 1, 'atm', 'Pa'), 101325);
    approx(convertUnit('Energy', 1, 'kWh', 'J'), 3.6e6);
  });
});
