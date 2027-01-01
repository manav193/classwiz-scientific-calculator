/**
 * Non-COMP/CMPLX Interactive Mode Workspaces:
 * - Mode 3: MATRIX & VECTOR
 * - Mode 4: EQUATION SOLVER (Quadratic, Cubic, 2x2 Linear, 3x3 Linear)
 * - Mode 5: CALCULUS & TABLE (Definite Integral, Derivative, f(x) Table)
 * - Mode 6: BASE-N, 44 CODATA CONSTANTS & UNIT CONVERSIONS
 */
import { formatDecimal, formatExact, recognizeExact } from '../engine/exact.js';
import { evaluateExpression } from '../engine/parser.js';
import {
  createMatrix,
  createVector,
  evaluateMatrixVectorExpr,
  formatMatrixOrVector,
} from '../engine/matrix.js';
import { solveQuadratic, solveCubic, solveLinearSystem } from '../engine/solver.js';
import { integrateDefinite, differentiateAt, generateFunctionTable, sumSeries } from '../engine/calculus.js';
import {
  evaluateBaseN,
  CODATA_CONSTANTS,
  UNIT_CATEGORIES,
  convertUnit,
} from '../engine/basen.js';

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(s) {
  return escapeHtml(s).replace(/"/g, '&quot;');
}

function formatSignedTerm(coeff, suffix) {
  const sign = coeff < 0 ? ' - ' : ' + ';
  return `${sign}${Math.abs(coeff)}${suffix}`;
}

function parseBoundValue(raw, angleMode, vars) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) throw new Error('Math ERROR');
  const direct = Number(trimmed);
  if (Number.isFinite(direct)) return direct;
  const res = evaluateExpression(trimmed, { mode: 'COMP', angleMode, vars, preferExact: false });
  if (typeof res.value !== 'number' || !Number.isFinite(res.value)) throw new Error('Math ERROR');
  return res.value;
}

export function createModePanelsController(panelEl, callbacks) {
  const state = {
    matrixTab: 'matrix', // 'matrix' | 'vector' | 'calc'
    activeMat: 'MatA',
    activeVct: 'VctA',
    matrices: {
      MatA: Object.assign(createMatrix(3, 3), { data: [[1, 2, 3], [0, 1, 4], [5, 6, 0]] }),
      MatB: Object.assign(createMatrix(3, 3), { data: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] }),
      MatC: createMatrix(2, 2),
    },
    vectors: {
      VctA: Object.assign(createVector(3), { data: [1, 2, 3] }),
      VctB: Object.assign(createVector(3), { data: [4, -5, 6] }),
      VctC: createVector(3),
    },
    matAns: null,
    vctAns: null,
    matExpr: 'Det(MatA)',

    eqTab: 'quad', // 'quad' | 'cubic' | 'lin2' | 'lin3'
    eqResult: null,

    calcTab: 'integral', // 'integral' | 'deriv' | 'table'
    calcResult: null,
    tableRows: [],

    basenTab: 'basen', // 'basen' | 'constants' | 'units'
    basenBase: 'DEC',
    basenExpr: '255',
    basenRes: evaluateBaseN('255', 'DEC'),
    constQuery: '',
    unitCat: 'Length',
    unitVal: '1',
    unitFrom: 'm',
    unitTo: 'ft',
  };

  function renderMatrixMode() {
    const m = state.matrices[state.activeMat];
    const v = state.vectors[state.activeVct];

    panelEl.innerHTML = `
      <div class="mode-tabs">
        <button type="button" class="mode-tab ${state.matrixTab === 'matrix' ? 'active' : ''}" data-mtab="matrix">Matrix Editor</button>
        <button type="button" class="mode-tab ${state.matrixTab === 'vector' ? 'active' : ''}" data-mtab="vector">Vector Editor</button>
        <button type="button" class="mode-tab ${state.matrixTab === 'calc' ? 'active' : ''}" data-mtab="calc">Mat/Vct Calc</button>
      </div>
      ${
        state.matrixTab === 'matrix'
          ? `
        <div class="form-grid">
          <div class="field">
            <label for="mat-select">Matrix</label>
            <select id="mat-select">
              <option value="MatA" ${state.activeMat === 'MatA' ? 'selected' : ''}>MatA</option>
              <option value="MatB" ${state.activeMat === 'MatB' ? 'selected' : ''}>MatB</option>
              <option value="MatC" ${state.activeMat === 'MatC' ? 'selected' : ''}>MatC</option>
            </select>
          </div>
          <div class="field">
            <label for="mat-rows">Rows</label>
            <select id="mat-rows">
              ${[1, 2, 3].map((n) => `<option value="${n}" ${m.rows === n ? 'selected' : ''}>${n}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="mat-cols">Cols</label>
            <select id="mat-cols">
              ${[1, 2, 3].map((n) => `<option value="${n}" ${m.cols === n ? 'selected' : ''}>${n}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="matrix-grid" style="grid-template-columns: repeat(${m.cols}, minmax(0, 1fr))">
          ${m.data
            .map((row, r) =>
              row
                .map(
                  (val, c) =>
                    `<input type="number" step="any" data-mcell="${r},${c}" aria-label="${state.activeMat}[${r + 1},${c + 1}]" value="${val}" />`
                )
                .join('')
            )
            .join('')}
        </div>
        <div class="action-row">
          <button type="button" class="btn-solve" data-mat-op="Det(${state.activeMat})">Det(${state.activeMat})</button>
          <button type="button" class="btn-secondary" data-mat-op="${state.activeMat}⁻¹">${state.activeMat}⁻¹</button>
          <button type="button" class="btn-secondary" data-mat-op="Trn(${state.activeMat})">Trn(${state.activeMat})</button>
          <button type="button" class="btn-secondary" data-mat-op="MatA×MatB">MatA×MatB</button>
        </div>
      `
          : state.matrixTab === 'vector'
          ? `
        <div class="form-grid">
          <div class="field">
            <label for="vct-select">Vector</label>
            <select id="vct-select">
              <option value="VctA" ${state.activeVct === 'VctA' ? 'selected' : ''}>VctA</option>
              <option value="VctB" ${state.activeVct === 'VctB' ? 'selected' : ''}>VctB</option>
              <option value="VctC" ${state.activeVct === 'VctC' ? 'selected' : ''}>VctC</option>
            </select>
          </div>
          <div class="field">
            <label for="vct-dim">Dimension</label>
            <select id="vct-dim">
              <option value="2" ${v.dim === 2 ? 'selected' : ''}>2D</option>
              <option value="3" ${v.dim === 3 ? 'selected' : ''}>3D</option>
            </select>
          </div>
        </div>
        <div class="matrix-grid" style="grid-template-columns: repeat(${v.dim}, minmax(0, 1fr))">
          ${v.data
            .map(
              (val, idx) =>
                `<input type="number" step="any" data-vcell="${idx}" aria-label="${state.activeVct}[${idx + 1}]" value="${val}" />`
            )
            .join('')}
        </div>
        <div class="action-row">
          <button type="button" class="btn-solve" data-mat-op="VctA·VctB">VctA · VctB</button>
          <button type="button" class="btn-secondary" data-mat-op="VctA×VctB">VctA × VctB</button>
          <button type="button" class="btn-secondary" data-mat-op="Abs(${state.activeVct})">|${state.activeVct}|</button>
          <button type="button" class="btn-secondary" data-mat-op="Angle(VctA,VctB)">∠(A,B)</button>
        </div>
      `
          : `
        <div class="field">
          <label for="mat-expr-input">Matrix / Vector Expression</label>
          <input id="mat-expr-input" type="text" value="${escapeAttr(state.matExpr)}" placeholder="e.g. MatA⁻¹ × MatB or VctA · VctB" />
        </div>
        <div class="action-row">
          <button type="button" class="btn-solve" id="btn-mat-eval">Evaluate</button>
          <button type="button" class="btn-secondary" data-mat-insert="MatA">MatA</button>
          <button type="button" class="btn-secondary" data-mat-insert="MatB">MatB</button>
          <button type="button" class="btn-secondary" data-mat-insert="⁻¹">⁻¹</button>
          <button type="button" class="btn-secondary" data-mat-insert="Det(">Det(</button>
          <button type="button" class="btn-secondary" data-mat-insert="Trn(">Trn(</button>
          <button type="button" class="btn-secondary" data-mat-insert="VctA">VctA</button>
          <button type="button" class="btn-secondary" data-mat-insert="VctB">VctB</button>
          <button type="button" class="btn-secondary" data-mat-insert="·">·</button>
          <button type="button" class="btn-secondary" data-mat-insert="×">×</button>
        </div>
      `
      }
    `;

    panelEl.querySelectorAll('[data-mtab]').forEach((b) => {
      b.addEventListener('click', () => {
        state.matrixTab = b.dataset.mtab;
        renderMatrixMode();
      });
    });

    const matSelect = panelEl.querySelector('#mat-select');
    if (matSelect) {
      matSelect.addEventListener('change', () => {
        state.activeMat = matSelect.value;
        renderMatrixMode();
      });
    }

    const resizeMat = (rows, cols) => {
      const old = state.matrices[state.activeMat];
      const next = createMatrix(rows, cols);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          next.data[r][c] = old.data[r]?.[c] ?? 0;
        }
      }
      state.matrices[state.activeMat] = next;
      renderMatrixMode();
    };

    const matRows = panelEl.querySelector('#mat-rows');
    const matCols = panelEl.querySelector('#mat-cols');
    if (matRows) matRows.addEventListener('change', () => resizeMat(Number(matRows.value), Number(matCols.value)));
    if (matCols) matCols.addEventListener('change', () => resizeMat(Number(matRows.value), Number(matCols.value)));

    panelEl.querySelectorAll('[data-mcell]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const [r, c] = inp.dataset.mcell.split(',').map(Number);
        state.matrices[state.activeMat].data[r][c] = Number(inp.value) || 0;
      });
    });

    const vctSelect = panelEl.querySelector('#vct-select');
    if (vctSelect) {
      vctSelect.addEventListener('change', () => {
        state.activeVct = vctSelect.value;
        renderMatrixMode();
      });
    }
    const vctDim = panelEl.querySelector('#vct-dim');
    if (vctDim) {
      vctDim.addEventListener('change', () => {
        const dim = Number(vctDim.value);
        const old = state.vectors[state.activeVct];
        const next = createVector(dim);
        for (let i = 0; i < dim; i++) next.data[i] = old.data[i] ?? 0;
        state.vectors[state.activeVct] = next;
        renderMatrixMode();
      });
    }
    panelEl.querySelectorAll('[data-vcell]').forEach((inp) => {
      inp.addEventListener('input', () => {
        state.vectors[state.activeVct].data[Number(inp.dataset.vcell)] = Number(inp.value) || 0;
      });
    });

    const runMatOp = (expr) => {
      state.matExpr = expr;
      try {
        const res = evaluateMatrixVectorExpr(expr, state, callbacks.getAngleMode());
        if (res && res.kind === 'matrix') state.matAns = res;
        if (res && res.kind === 'vector') state.vctAns = res;
        const formatted = formatMatrixOrVector(res, { exact: false });
        const exactFormatted = formatMatrixOrVector(res, { exact: true });
        callbacks.publishResult({
          mode: 'MATRIX',
          expr,
          display: formatted,
          exactDisplay: exactFormatted,
          decimalDisplay: formatted,
          compact: typeof res !== 'number',
          numericAns: typeof res === 'number' ? res : null,
        });
      } catch (err) {
        callbacks.publishError(expr, err.message);
      }
    };

    panelEl.querySelectorAll('[data-mat-op]').forEach((b) => {
      b.addEventListener('click', () => runMatOp(b.dataset.matOp));
    });

    const exprInput = panelEl.querySelector('#mat-expr-input');
    const evalBtn = panelEl.querySelector('#btn-mat-eval');
    if (exprInput && evalBtn) {
      exprInput.addEventListener('input', () => { state.matExpr = exprInput.value; });
      exprInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); runMatOp(exprInput.value); }
      });
      evalBtn.addEventListener('click', () => runMatOp(exprInput.value));
      panelEl.querySelectorAll('[data-mat-insert]').forEach((b) => {
        b.addEventListener('click', () => {
          exprInput.value += b.dataset.matInsert;
          state.matExpr = exprInput.value;
          exprInput.focus();
        });
      });
    }
  }

  function renderEquationMode() {
    const tab = state.eqTab;
    panelEl.innerHTML = `
      <div class="mode-tabs">
        <button type="button" class="mode-tab ${tab === 'quad' ? 'active' : ''}" data-etab="quad">Quadratic</button>
        <button type="button" class="mode-tab ${tab === 'cubic' ? 'active' : ''}" data-etab="cubic">Cubic</button>
        <button type="button" class="mode-tab ${tab === 'lin2' ? 'active' : ''}" data-etab="lin2">2×2 Linear</button>
        <button type="button" class="mode-tab ${tab === 'lin3' ? 'active' : ''}" data-etab="lin3">3×3 Linear</button>
      </div>
      ${
        tab === 'quad'
          ? `
        <div class="modal-hint">ax² + bx + c = 0</div>
        <div class="form-grid">
          <div class="field"><label for="eq-qa">a</label><input id="eq-qa" type="number" step="any" value="1" /></div>
          <div class="field"><label for="eq-qb">b</label><input id="eq-qb" type="number" step="any" value="-5" /></div>
          <div class="field"><label for="eq-qc">c</label><input id="eq-qc" type="number" step="any" value="6" /></div>
        </div>
      `
          : tab === 'cubic'
          ? `
        <div class="modal-hint">ax³ + bx² + cx + d = 0</div>
        <div class="form-grid">
          <div class="field"><label for="eq-ca">a</label><input id="eq-ca" type="number" step="any" value="1" /></div>
          <div class="field"><label for="eq-cb">b</label><input id="eq-cb" type="number" step="any" value="-6" /></div>
          <div class="field"><label for="eq-cc">c</label><input id="eq-cc" type="number" step="any" value="11" /></div>
          <div class="field"><label for="eq-cd">d</label><input id="eq-cd" type="number" step="any" value="-6" /></div>
        </div>
      `
          : tab === 'lin2'
          ? `
        <div class="modal-hint">a₁x + b₁y = c₁ ; a₂x + b₂y = c₂</div>
        <div class="matrix-grid" style="grid-template-columns: repeat(3, minmax(0, 1fr))">
          <input id="l2-00" type="number" step="any" value="2" aria-label="a1" />
          <input id="l2-01" type="number" step="any" value="3" aria-label="b1" />
          <input id="l2-02" type="number" step="any" value="8" aria-label="c1" />
          <input id="l2-10" type="number" step="any" value="5" aria-label="a2" />
          <input id="l2-11" type="number" step="any" value="-1" aria-label="b2" />
          <input id="l2-12" type="number" step="any" value="3" aria-label="c2" />
        </div>
      `
          : `
        <div class="modal-hint">aₙx + bₙy + cₙz = dₙ (3×3 System)</div>
        <div class="matrix-grid" style="grid-template-columns: repeat(4, minmax(0, 1fr))">
          <input id="l3-00" type="number" step="any" value="2" aria-label="r1c1" />
          <input id="l3-01" type="number" step="any" value="1" aria-label="r1c2" />
          <input id="l3-02" type="number" step="any" value="-1" aria-label="r1c3" />
          <input id="l3-03" type="number" step="any" value="8" aria-label="r1b" />
          <input id="l3-10" type="number" step="any" value="-3" aria-label="r2c1" />
          <input id="l3-11" type="number" step="any" value="-1" aria-label="r2c2" />
          <input id="l3-12" type="number" step="any" value="2" aria-label="r2c3" />
          <input id="l3-13" type="number" step="any" value="-11" aria-label="r2b" />
          <input id="l3-20" type="number" step="any" value="-2" aria-label="r3c1" />
          <input id="l3-21" type="number" step="any" value="1" aria-label="r3c2" />
          <input id="l3-22" type="number" step="any" value="2" aria-label="r3c3" />
          <input id="l3-23" type="number" step="any" value="-3" aria-label="r3b" />
        </div>
      `
      }
      <div class="action-row">
        <button type="button" class="btn-solve" id="btn-eq-solve">Solve Equation</button>
      </div>
      <div id="eq-output" class="result-card ${state.eqResult ? '' : 'hidden'}">${state.eqResult || ''}</div>
    `;

    panelEl.querySelectorAll('[data-etab]').forEach((b) => {
      b.addEventListener('click', () => {
        state.eqTab = b.dataset.etab;
        state.eqResult = null;
        renderEquationMode();
      });
    });

    const solveCurrentEq = () => {
      const val = (id) => Number(panelEl.querySelector(`#${id}`).value);
      try {
        let exprLabel = '';
        let lines = [];
        if (state.eqTab === 'quad') {
          const [a, b, c] = [val('eq-qa'), val('eq-qb'), val('eq-qc')];
          exprLabel = `${a}x²${formatSignedTerm(b, 'x')}${formatSignedTerm(c, '')} = 0`;
          const res = solveQuadratic(a, b, c);
          if (res.message) lines = [res.message];
          else {
            lines = res.roots.map((r, i) => `x${i + 1} = ${r.formatRect()}`);
            if (res.vertex) {
              lines.push(`${res.vertex.extremum}: (${formatDecimal(res.vertex.x)}, ${formatDecimal(res.vertex.y)})`);
            }
          }
        } else if (state.eqTab === 'cubic') {
          const [a, b, c, d] = [val('eq-ca'), val('eq-cb'), val('eq-cc'), val('eq-cd')];
          exprLabel = `${a}x³${formatSignedTerm(b, 'x²')}${formatSignedTerm(c, 'x')}${formatSignedTerm(d, '')} = 0`;
          const res = solveCubic(a, b, c, d);
          if (res.message) lines = [res.message];
          else lines = res.roots.map((r, i) => `x${i + 1} = ${r.formatRect()}`);
        } else if (state.eqTab === 'lin2') {
          const A = [[val('l2-00'), val('l2-01')], [val('l2-10'), val('l2-11')]];
          const b = [val('l2-02'), val('l2-12')];
          exprLabel = '2×2 Linear System';
          const res = solveLinearSystem(A, b);
          lines = res.status === 'unique'
            ? [`x = ${res.formatted[0]}`, `y = ${res.formatted[1]}`]
            : [res.message];
        } else {
          const A = [
            [val('l3-00'), val('l3-01'), val('l3-02')],
            [val('l3-10'), val('l3-11'), val('l3-12')],
            [val('l3-20'), val('l3-21'), val('l3-22')],
          ];
          const b = [val('l3-03'), val('l3-13'), val('l3-23')];
          exprLabel = '3×3 Linear System';
          const res = solveLinearSystem(A, b);
          lines = res.status === 'unique'
            ? [`x = ${res.formatted[0]}`, `y = ${res.formatted[1]}`, `z = ${res.formatted[2]}`]
            : [res.message];
        }
        const summary = lines.join(' | ');
        state.eqResult = lines.map((l) => `<div>${escapeHtml(l)}</div>`).join('');
        const outEl = panelEl.querySelector('#eq-output');
        outEl.innerHTML = state.eqResult;
        outEl.classList.remove('hidden');
        callbacks.publishResult({
          mode: 'EQUATION',
          expr: exprLabel,
          display: summary,
          exactDisplay: summary,
          decimalDisplay: summary,
          compact: true,
        });
      } catch (err) {
        callbacks.publishError('Equation', err.message);
      }
    };

    panelEl.querySelector('#btn-eq-solve').addEventListener('click', solveCurrentEq);
    panelEl.querySelectorAll('input').forEach((inp) => {
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); solveCurrentEq(); }
      });
    });
  }

  function renderCalculusMode() {
    const tab = state.calcTab;
    panelEl.innerHTML = `
      <div class="mode-tabs">
        <button type="button" class="mode-tab ${tab === 'integral' ? 'active' : ''}" data-ctab="integral">∫ₐᵇ f(x)dx</button>
        <button type="button" class="mode-tab ${tab === 'deriv' ? 'active' : ''}" data-ctab="deriv">d/dx f(x)</button>
        <button type="button" class="mode-tab ${tab === 'sum' ? 'active' : ''}" data-ctab="sum">Σ f(x)</button>
        <button type="button" class="mode-tab ${tab === 'table' ? 'active' : ''}" data-ctab="table">f(x) Table</button>
      </div>
      ${
        tab === 'integral'
          ? `
        <div class="field"><label for="calc-int-fx">f(x)</label><input id="calc-int-fx" type="text" value="x^2" placeholder="e.g. sin(x) or x^2" /></div>
        <div class="form-grid">
          <div class="field"><label for="calc-int-a">Lower bound a</label><input id="calc-int-a" type="text" inputmode="decimal" value="0" placeholder="0 or -π" /></div>
          <div class="field"><label for="calc-int-b">Upper bound b</label><input id="calc-int-b" type="text" inputmode="decimal" value="3" placeholder="3 or π" /></div>
        </div>
        <div class="action-row"><button type="button" class="btn-solve" id="btn-calc-run">Compute Integral</button></div>
      `
          : tab === 'deriv'
          ? `
        <div class="field"><label for="calc-der-fx">f(x)</label><input id="calc-der-fx" type="text" value="x^3 + 2x" placeholder="e.g. sin(x) or x^3" /></div>
        <div class="field"><label for="calc-der-x0">At x = a</label><input id="calc-der-x0" type="text" inputmode="decimal" value="2" placeholder="2 or π/4" /></div>
        <div class="action-row"><button type="button" class="btn-solve" id="btn-calc-run">Compute Derivative</button></div>
      `
          : tab === 'sum'
          ? `
        <div class="field"><label for="calc-sum-fx">f(x)</label><input id="calc-sum-fx" type="text" value="x" placeholder="e.g. x^2 or 1/2^x" /></div>
        <div class="form-grid">
          <div class="field"><label for="calc-sum-a">Start (a)</label><input id="calc-sum-a" type="text" inputmode="numeric" value="1" placeholder="1" /></div>
          <div class="field"><label for="calc-sum-b">End (b)</label><input id="calc-sum-b" type="text" inputmode="numeric" value="10" placeholder="10" /></div>
        </div>
        <div class="action-row"><button type="button" class="btn-solve" id="btn-calc-run">Compute Sum</button></div>
      `
          : `
        <div class="form-grid">
          <div class="field"><label for="calc-tbl-fx">f(x)</label><input id="calc-tbl-fx" type="text" value="x^2 - 1" /></div>
          <div class="field"><label for="calc-tbl-gx">g(x) (optional)</label><input id="calc-tbl-gx" type="text" value="" placeholder="2x" /></div>
        </div>
        <div class="form-grid">
          <div class="field"><label for="calc-tbl-start">Start</label><input id="calc-tbl-start" type="number" step="any" value="-2" /></div>
          <div class="field"><label for="calc-tbl-end">End</label><input id="calc-tbl-end" type="number" step="any" value="2" /></div>
          <div class="field"><label for="calc-tbl-step">Step</label><input id="calc-tbl-step" type="number" step="any" value="1" /></div>
        </div>
        <div class="action-row"><button type="button" class="btn-solve" id="btn-calc-run">Generate Table</button></div>
        <div id="calc-table-wrap" class="table-scroll ${state.tableRows.length ? '' : 'hidden'}">
          ${renderTableHTML(state.tableRows)}
        </div>
      `
      }
    `;

    panelEl.querySelectorAll('[data-ctab]').forEach((b) => {
      b.addEventListener('click', () => {
        state.calcTab = b.dataset.ctab;
        renderCalculusMode();
      });
    });

    const runCalc = () => {
      const angleMode = callbacks.getAngleMode();
      const vars = callbacks.getVars();
      try {
        if (state.calcTab === 'integral') {
          const fx = panelEl.querySelector('#calc-int-fx').value;
          const rawA = panelEl.querySelector('#calc-int-a').value;
          const rawB = panelEl.querySelector('#calc-int-b').value;
          const a = parseBoundValue(rawA, angleMode, vars);
          const b = parseBoundValue(rawB, angleMode, vars);
          const res = integrateDefinite(fx, a, b, { angleMode, vars });
          const disp = formatDecimal(res.value);
          callbacks.publishResult({
            mode: 'CALCULUS',
            expr: `∫(${fx}, ${rawA.trim()}..${rawB.trim()})`,
            display: disp,
            exactDisplay: disp,
            decimalDisplay: disp,
            numericAns: res.value,
          });
        } else if (state.calcTab === 'deriv') {
          const fx = panelEl.querySelector('#calc-der-fx').value;
          const rawX0 = panelEl.querySelector('#calc-der-x0').value;
          const x0 = parseBoundValue(rawX0, angleMode, vars);
          const val = differentiateAt(fx, x0, { angleMode, vars });
          const disp = formatDecimal(val);
          callbacks.publishResult({
            mode: 'CALCULUS',
            expr: `d/dx(${fx})|x=${rawX0.trim()}`,
            display: disp,
            exactDisplay: disp,
            decimalDisplay: disp,
            numericAns: val,
          });
        } else if (state.calcTab === 'sum') {
          const fx = panelEl.querySelector('#calc-sum-fx').value;
          const rawA = panelEl.querySelector('#calc-sum-a').value;
          const rawB = panelEl.querySelector('#calc-sum-b').value;
          const a = parseBoundValue(rawA, angleMode, vars);
          const b = parseBoundValue(rawB, angleMode, vars);
          const res = sumSeries(fx, a, b, { angleMode, vars });
          const disp = formatDecimal(res.value);
          const recognized = recognizeExact(res.value);
          const exactDisp = recognized ? formatExact(recognized) : disp;
          callbacks.publishResult({
            mode: 'CALCULUS',
            expr: `Σ(${fx}, ${rawA.trim()}..${rawB.trim()})`,
            display: disp,
            exactDisplay: exactDisp,
            decimalDisplay: disp,
            numericAns: res.value,
          });
        } else {
          const fx = panelEl.querySelector('#calc-tbl-fx').value;
          const gx = panelEl.querySelector('#calc-tbl-gx').value;
          const start = Number(panelEl.querySelector('#calc-tbl-start').value);
          const end = Number(panelEl.querySelector('#calc-tbl-end').value);
          const step = Number(panelEl.querySelector('#calc-tbl-step').value);
          const rows = generateFunctionTable(fx, gx, start, end, step, { angleMode, vars });
          state.tableRows = rows;
          const wrap = panelEl.querySelector('#calc-table-wrap');
          wrap.innerHTML = renderTableHTML(rows);
          wrap.classList.remove('hidden');
          callbacks.publishResult({
            mode: 'TABLE',
            expr: `Table f(x)=${fx} [${start}:${step}:${end}]`,
            display: `${rows.length} rows generated`,
            exactDisplay: `${rows.length} rows generated`,
            decimalDisplay: `${rows.length} rows generated`,
            compact: true,
          });
        }
      } catch (err) {
        callbacks.publishError('Calculus', err.message);
      }
    };

    panelEl.querySelector('#btn-calc-run').addEventListener('click', runCalc);
    panelEl.querySelectorAll('input').forEach((inp) => {
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); runCalc(); }
      });
    });
  }

  function renderTableHTML(rows) {
    if (!rows.length) return '';
    const hasG = rows[0].gx !== null;
    return `
      <table class="data-table">
        <caption class="visually-hidden">Function table values</caption>
        <thead>
          <tr><th scope="col">x</th><th scope="col">f(x)</th>${hasG ? '<th scope="col">g(x)</th>' : ''}</tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (r) => `
            <tr>
              <td>${formatDecimal(r.x)}</td>
              <td>${typeof r.fx === 'number' ? formatDecimal(r.fx) : escapeHtml(r.fx)}</td>
              ${hasG ? `<td>${typeof r.gx === 'number' ? formatDecimal(r.gx) : escapeHtml(r.gx)}</td>` : ''}
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;
  }

  function renderBaseNMode() {
    const tab = state.basenTab;
    const filteredConsts = CODATA_CONSTANTS.filter((c) => {
      const q = state.constQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        c.symbol.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.id.includes(q) ||
        c.cat.toLowerCase().includes(q)
      );
    });

    const catInfo = UNIT_CATEGORIES[state.unitCat];
    const unitKeys = Object.keys(catInfo.units);
    let convertedDisplay = '';
    try {
      const num = Number(state.unitVal);
      if (state.unitVal !== '' && Number.isFinite(num)) {
        convertedDisplay = formatDecimal(convertUnit(state.unitCat, num, state.unitFrom, state.unitTo));
      } else {
        convertedDisplay = '—';
      }
    } catch {
      convertedDisplay = 'ERROR';
    }

    panelEl.innerHTML = `
      <div class="mode-tabs">
        <button type="button" class="mode-tab ${tab === 'basen' ? 'active' : ''}" data-btab="basen">BASE-N</button>
        <button type="button" class="mode-tab ${tab === 'constants' ? 'active' : ''}" data-btab="constants">CODATA (44)</button>
        <button type="button" class="mode-tab ${tab === 'units' ? 'active' : ''}" data-btab="units">Unit Conv</button>
      </div>
      ${
        tab === 'basen'
          ? `
        <div class="form-grid">
          <div class="field">
            <label for="basen-base">Input Base</label>
            <select id="basen-base">
              ${['DEC', 'HEX', 'BIN', 'OCT']
                .map((b) => `<option value="${b}" ${state.basenBase === b ? 'selected' : ''}>${b}</option>`)
                .join('')}
            </select>
          </div>
          <div class="field">
            <label for="basen-expr">Expression / Value</label>
            <input id="basen-expr" type="text" value="${escapeAttr(state.basenExpr)}" placeholder="e.g. FF AND 0F" />
          </div>
        </div>
        <div class="action-row">
          <button type="button" class="btn-solve" id="btn-basen-eval">Convert / Eval</button>
          ${['AND', 'OR', 'XOR', 'NOT ', '<<', '>>']
            .map((op) => `<button type="button" class="btn-secondary" data-bop=" ${op} ">${op.trim()}</button>`)
            .join('')}
        </div>
        <div class="basen-readout">
          ${['DEC', 'HEX', 'BIN', 'OCT']
            .map(
              (b) => `
            <button type="button" class="basen-row ${state.basenBase === b ? 'active' : ''}" data-switch-base="${b}" aria-pressed="${state.basenBase === b}">
              <span class="basen-tag">${b}</span>
              <span class="basen-val" data-testid="basen-${b.toLowerCase()}">${state.basenRes ? state.basenRes[b] : '—'}</span>
            </button>`
            )
            .join('')}
        </div>
      `
          : tab === 'constants'
          ? `
        <div class="field">
          <label for="const-search">Search 44 CODATA Constants</label>
          <input id="const-search" type="text" value="${escapeAttr(state.constQuery)}" placeholder="Search e.g. Planck, c, NA, g, ε0..." />
        </div>
        <div class="const-list">
          ${filteredConsts
            .map(
              (c) => `
            <button type="button" class="const-item" data-const-val="${c.value}" data-const-sym="${escapeAttr(c.symbol)}">
              <span class="const-left">
                <span class="const-sym">#${c.id} ${escapeHtml(c.symbol)}</span>
                <span class="const-name">${escapeHtml(c.name)}</span>
              </span>
              <span class="const-val">${c.value}<br/><small>${escapeHtml(c.unit)}</small></span>
            </button>`
            )
            .join('')}
        </div>
      `
          : `
        <div class="form-grid">
          <div class="field">
            <label for="unit-cat">Category</label>
            <select id="unit-cat">
              ${Object.keys(UNIT_CATEGORIES)
                .map((c) => `<option value="${c}" ${state.unitCat === c ? 'selected' : ''}>${c}</option>`)
                .join('')}
            </select>
          </div>
          <div class="field">
            <label for="unit-val">Value</label>
            <input id="unit-val" type="number" step="any" value="${escapeAttr(state.unitVal)}" />
          </div>
        </div>
        <div class="form-grid">
          <div class="field">
            <label for="unit-from">From</label>
            <select id="unit-from">
              ${unitKeys
                .map((u) => `<option value="${u}" ${state.unitFrom === u ? 'selected' : ''}>${catInfo.units[u].label}</option>`)
                .join('')}
            </select>
          </div>
          <div class="field">
            <label for="unit-to">To</label>
            <select id="unit-to">
              ${unitKeys
                .map((u) => `<option value="${u}" ${state.unitTo === u ? 'selected' : ''}>${catInfo.units[u].label}</option>`)
                .join('')}
            </select>
          </div>
        </div>
        <div class="result-card">
          <div>Result: <strong id="unit-result-val">${convertedDisplay}</strong> <span id="unit-result-unit">${escapeHtml(state.unitTo)}</span></div>
        </div>
        <div class="action-row">
          <button type="button" class="btn-secondary" id="btn-unit-swap">⇄ Swap</button>
          <button type="button" class="btn-solve" id="btn-unit-log">Send to LCD &amp; Tape</button>
        </div>
      `
      }
    `;

    panelEl.querySelectorAll('[data-btab]').forEach((b) => {
      b.addEventListener('click', () => {
        state.basenTab = b.dataset.btab;
        renderBaseNMode();
      });
    });

    if (tab === 'basen') {
      const baseSel = panelEl.querySelector('#basen-base');
      const exprInp = panelEl.querySelector('#basen-expr');
      const runBaseN = () => {
        state.basenBase = baseSel.value;
        state.basenExpr = exprInp.value;
        try {
          const res = evaluateBaseN(state.basenExpr, state.basenBase);
          state.basenRes = res;
          callbacks.publishResult({
            mode: `BASE-${state.basenBase}`,
            expr: state.basenExpr,
            display: res[state.basenBase],
            exactDisplay: res[state.basenBase],
            decimalDisplay: res[state.basenBase],
            numericAns: res.int32,
          });
          renderBaseNMode();
        } catch (err) {
          callbacks.publishError(state.basenExpr, err.message);
        }
      };

      baseSel.addEventListener('change', () => {
        state.basenBase = baseSel.value;
        if (state.basenRes) {
          state.basenExpr = state.basenRes[state.basenBase];
          exprInp.value = state.basenExpr;
        }
        renderBaseNMode();
      });

      panelEl.querySelector('#btn-basen-eval').addEventListener('click', runBaseN);
      exprInp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); runBaseN(); }
      });
      panelEl.querySelectorAll('[data-bop]').forEach((b) => {
        b.addEventListener('click', () => {
          exprInp.value += b.dataset.bop;
          state.basenExpr = exprInp.value;
          exprInp.focus();
        });
      });
      panelEl.querySelectorAll('[data-switch-base]').forEach((row) => {
        row.addEventListener('click', () => {
          state.basenBase = row.dataset.switchBase;
          if (state.basenRes) state.basenExpr = state.basenRes[state.basenBase];
          renderBaseNMode();
        });
      });
    } else if (tab === 'constants') {
      const search = panelEl.querySelector('#const-search');
      search.addEventListener('input', () => {
        state.constQuery = search.value;
        renderBaseNMode();
        const nextSearch = panelEl.querySelector('#const-search');
        nextSearch.focus();
        nextSearch.setSelectionRange(state.constQuery.length, state.constQuery.length);
      });
      panelEl.querySelectorAll('.const-item').forEach((item) => {
        item.addEventListener('click', () => {
          callbacks.insertConstant(item.dataset.constVal, item.dataset.constSym);
        });
      });
    } else if (tab === 'units') {
      const catSel = panelEl.querySelector('#unit-cat');
      const valInp = panelEl.querySelector('#unit-val');
      const fromSel = panelEl.querySelector('#unit-from');
      const toSel = panelEl.querySelector('#unit-to');

      catSel.addEventListener('change', () => {
        state.unitCat = catSel.value;
        const keys = Object.keys(UNIT_CATEGORIES[state.unitCat].units);
        state.unitFrom = keys[0];
        state.unitTo = keys[1] || keys[0];
        renderBaseNMode();
      });

      const refreshUnitOut = () => {
        state.unitVal = valInp.value;
        state.unitFrom = fromSel.value;
        state.unitTo = toSel.value;
        panelEl.querySelector('#unit-result-unit').textContent = state.unitTo;
        try {
          const num = Number(state.unitVal);
          if (state.unitVal === '' || !Number.isFinite(num)) {
            panelEl.querySelector('#unit-result-val').textContent = '—';
            return;
          }
          const out = formatDecimal(convertUnit(state.unitCat, num, state.unitFrom, state.unitTo));
          panelEl.querySelector('#unit-result-val').textContent = out;
        } catch {
          panelEl.querySelector('#unit-result-val').textContent = 'ERROR';
        }
      };

      valInp.addEventListener('input', refreshUnitOut);
      fromSel.addEventListener('change', refreshUnitOut);
      toSel.addEventListener('change', refreshUnitOut);

      panelEl.querySelector('#btn-unit-swap').addEventListener('click', () => {
        [state.unitFrom, state.unitTo] = [state.unitTo, state.unitFrom];
        renderBaseNMode();
      });

      panelEl.querySelector('#btn-unit-log').addEventListener('click', () => {
        try {
          const num = Number(state.unitVal);
          if (state.unitVal === '' || !Number.isFinite(num)) throw new Error('Invalid value');
          const val = convertUnit(state.unitCat, num, state.unitFrom, state.unitTo);
          const disp = `${formatDecimal(val)} ${state.unitTo}`;
          callbacks.publishResult({
            mode: 'CONV',
            expr: `${state.unitVal} ${state.unitFrom} → ${state.unitTo}`,
            display: disp,
            exactDisplay: disp,
            decimalDisplay: disp,
            numericAns: val,
          });
        } catch (err) {
          callbacks.publishError('Unit Conv', err.message);
        }
      });
    }
  }

  return {
    show(mode, subTab) {
      if (mode === 'MATRIX') {
        if (subTab) state.matrixTab = subTab;
        panelEl.classList.remove('hidden');
        renderMatrixMode();
      } else if (mode === 'EQUATION') {
        if (subTab) state.eqTab = subTab;
        panelEl.classList.remove('hidden');
        renderEquationMode();
      } else if (mode === 'CALCULUS') {
        if (subTab) state.calcTab = subTab;
        panelEl.classList.remove('hidden');
        renderCalculusMode();
      } else if (mode === 'BASEN') {
        if (subTab) state.basenTab = subTab;
        panelEl.classList.remove('hidden');
        renderBaseNMode();
      } else {
        panelEl.classList.add('hidden');
        panelEl.innerHTML = '';
      }
    },
    getSubState() {
      return state;
    },
  };
}
