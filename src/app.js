/**
 * Main Application Controller for ClassWiz fx-991EX Pro.
 * Connects LCD display, keypad, multi-mode panels, variable memory,
 * physical keyboard shortcuts, calculation tape, and PWA service worker.
 */
import { evaluateExpression } from './engine/parser.js';
import { formatDecimal, formatDMS } from './engine/exact.js';
import { Complex } from './engine/complex.js';
import { renderKeypad } from './ui/keypad.js';
import { createModePanelsController } from './ui/modes.js';

const STORAGE_KEY = 'classwiz_pro_state_v1';
const VAR_NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'X', 'Y', 'M'];

const state = {
  mode: 'COMP', // COMP | CMPLX | MATRIX | EQUATION | CALCULUS | BASEN
  angleMode: 'DEG', // DEG | RAD | GRAD
  theme: 'dark',
  shift: false,
  alpha: false,
  hyp: false,
  stoMode: 'NONE', // NONE | STO | RCL
  expr: '',
  cursorPos: 0,
  justEvaluated: false,
  lastResult: {
    mode: 'COMP',
    value: 0,
    exact: null,
    exactDisplay: '0',
    decimalDisplay: '0',
    hasExactDiff: false,
    showExact: true,
    dmsActive: false,
    cmplxView: 'RECT', // RECT | POLAR
    complex: null,
  },
  vars: {
    A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, X: 0, Y: 0, M: 0,
    Ans: 0,
    _AnsExact: null,
  },
  tape: [],
  historyCursor: -1,
};

// DOM references
const exprInput = document.getElementById('lcd-expr-input');
const resultDisplay = document.getElementById('lcd-result-display');
const resultPrefix = document.getElementById('lcd-result-prefix');
const indShift = document.getElementById('ind-shift');
const indAlpha = document.getElementById('ind-alpha');
const indSto = document.getElementById('ind-sto');
const indRcl = document.getElementById('ind-rcl');
const indHyp = document.getElementById('ind-hyp');
const indMode = document.getElementById('ind-mode');
const indMem = document.getElementById('ind-mem');
const btnAngleCycle = document.getElementById('btn-angle-cycle');
const btnSdBadge = document.getElementById('btn-sd-badge');
const btnTheme = document.getElementById('btn-theme');
const currentModePill = document.getElementById('current-mode-pill');
const contextStrip = document.getElementById('context-strip');
const modePanel = document.getElementById('mode-panel');
const keypadContainer = document.getElementById('keypad-container');
const sciGrid = document.getElementById('sci-grid');
const numGrid = document.getElementById('num-grid');
const tapeSidebar = document.getElementById('tape-sidebar');
const tapeList = document.getElementById('tape-list');
const tapeCount = document.getElementById('tape-count');
const modeModal = document.getElementById('mode-modal');
const varModal = document.getElementById('var-modal');
const varGrid = document.getElementById('var-grid');
const toastEl = document.getElementById('toast');

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2000);
}

function formatVarValue(v) {
  if (v instanceof Complex) return v.formatRect();
  return formatDecimal(Number(v) || 0);
}

function getStorableResultValue() {
  if (state.lastResult.mode === 'CMPLX' && state.lastResult.complex) {
    const z = state.lastResult.complex;
    return Math.abs(z.im) < 1e-12 ? z.re : new Complex(z.re, z.im);
  }
  if (typeof state.lastResult.value === 'number' && Number.isFinite(state.lastResult.value)) {
    return state.lastResult.value;
  }
  if (state.vars.Ans instanceof Complex) {
    const z = state.vars.Ans;
    return Math.abs(z.im) < 1e-12 ? z.re : new Complex(z.re, z.im);
  }
  return Number(state.vars.Ans) || 0;
}

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved.theme === 'light' || saved.theme === 'dark') state.theme = saved.theme;
    if (['DEG', 'RAD', 'GRAD'].includes(saved.angleMode)) state.angleMode = saved.angleMode;
    if (saved.vars) {
      for (const k of VAR_NAMES) {
        const val = saved.vars[k];
        if (typeof val === 'number' && Number.isFinite(val)) {
          state.vars[k] = val;
        } else if (
          val &&
          typeof val === 'object' &&
          val.__complex &&
          Number.isFinite(val.re) &&
          Number.isFinite(val.im)
        ) {
          state.vars[k] = new Complex(val.re, val.im);
        }
      }
    }
    if (Array.isArray(saved.tape)) {
      state.tape = saved.tape.slice(0, 100);
    }
  } catch {
    // Ignore storage errors
  }
}

function savePersistedState() {
  try {
    const cleanVars = {};
    for (const k of VAR_NAMES) {
      const v = state.vars[k];
      cleanVars[k] = v instanceof Complex ? { __complex: true, re: v.re, im: v.im } : v;
    }
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        theme: state.theme,
        angleMode: state.angleMode,
        vars: cleanVars,
        tape: state.tape.slice(0, 100),
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme);
  const metaColorScheme = document.querySelector('meta[name="color-scheme"]');
  if (metaColorScheme) {
    metaColorScheme.setAttribute('content', state.theme);
  }
  const nextLabel = state.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
  btnTheme.setAttribute('aria-label', nextLabel);
  btnTheme.setAttribute('title', nextLabel);
}

function updateIndicators() {
  indShift.classList.toggle('active', state.shift);
  indAlpha.classList.toggle('active', state.alpha);
  indSto.classList.toggle('active', state.stoMode === 'STO');
  indRcl.classList.toggle('active', state.stoMode === 'RCL');
  indHyp.classList.toggle('active', state.hyp);
  indMode.textContent = state.mode;
  currentModePill.textContent = state.mode;
  btnAngleCycle.textContent = state.angleMode;
  const memActive = state.vars.M instanceof Complex
    ? state.vars.M.abs() > 1e-15
    : Math.abs(state.vars.M) > 1e-15;
  indMem.classList.toggle('active', memActive);

  const shiftBtn = document.querySelector('[data-action="SHIFT"]');
  const alphaBtn = document.querySelector('[data-action="ALPHA"]');
  const hypBtn = document.querySelector('[data-key-id="hyp"]');
  const stoBtn = document.querySelector('[data-key-id="sto"]');
  if (shiftBtn) {
    shiftBtn.classList.toggle('active-mod', state.shift);
    shiftBtn.setAttribute('aria-pressed', String(state.shift));
  }
  if (alphaBtn) {
    alphaBtn.classList.toggle('active-mod', state.alpha);
    alphaBtn.setAttribute('aria-pressed', String(state.alpha));
  }
  if (hypBtn) {
    hypBtn.classList.toggle('active-mod', state.hyp);
    hypBtn.setAttribute('aria-pressed', String(state.hyp));
  }
  if (stoBtn) {
    stoBtn.classList.toggle('active-mod', state.stoMode !== 'NONE');
    stoBtn.setAttribute('aria-pressed', String(state.stoMode !== 'NONE'));
  }

  const sdExactActive = Boolean(state.lastResult.showExact && state.lastResult.hasExactDiff);
  btnSdBadge.classList.toggle('active', sdExactActive);
  btnSdBadge.setAttribute('aria-pressed', String(sdExactActive));
}

function clearModifiers() {
  state.shift = false;
  state.alpha = false;
  state.hyp = false;
  state.stoMode = 'NONE';
  updateIndicators();
}

function syncExprFromInput() {
  state.expr = exprInput.value;
  state.cursorPos = exprInput.selectionStart ?? state.expr.length;
  state.justEvaluated = false;
}

const CONTINUATION_TOKENS = new Set([
  '+', '−', '×', '÷', '/', '^', '²', '³', '⁻¹', '!', '%', '×10^', ' nPr ', ' nCr ', 'ⁿ√', '∠',
]);

function insertAtCursor(text, { allowContinuation = true } = {}) {
  if (state.justEvaluated && document.activeElement !== exprInput) {
    state.justEvaluated = false;
    if (allowContinuation && !state.lastResult.error && CONTINUATION_TOKENS.has(text)) {
      const next = `Ans${text}`;
      exprInput.value = next;
      state.expr = next;
      state.cursorPos = next.length;
      try {
        exprInput.setSelectionRange(next.length, next.length);
      } catch {
        // Ignore if hidden
      }
      return;
    }
    exprInput.value = text;
    state.expr = text;
    state.cursorPos = text.length;
    try {
      exprInput.setSelectionRange(text.length, text.length);
    } catch {
      // Ignore if hidden
    }
    return;
  }

  state.justEvaluated = false;
  const start = exprInput.selectionStart ?? state.expr.length;
  const end = exprInput.selectionEnd ?? start;
  const current = exprInput.value;
  const next = current.slice(0, start) + text + current.slice(end);
  exprInput.value = next;
  state.expr = next;
  const nextPos = start + text.length;
  state.cursorPos = nextPos;
  try {
    exprInput.setSelectionRange(nextPos, nextPos);
  } catch {
    // Ignore if hidden
  }
}

function backspaceAtCursor() {
  state.justEvaluated = false;
  const start = exprInput.selectionStart ?? exprInput.value.length;
  const end = exprInput.selectionEnd ?? start;
  const current = exprInput.value;
  if (start !== end) {
    exprInput.value = current.slice(0, start) + current.slice(end);
    exprInput.setSelectionRange(start, start);
  } else if (start > 0) {
    exprInput.value = current.slice(0, start - 1) + current.slice(start);
    exprInput.setSelectionRange(start - 1, start - 1);
  }
  syncExprFromInput();
}

function moveCursor(delta) {
  state.justEvaluated = false;
  const pos = exprInput.selectionStart ?? exprInput.value.length;
  const next = Math.max(0, Math.min(exprInput.value.length, pos + delta));
  exprInput.focus();
  exprInput.setSelectionRange(next, next);
  state.cursorPos = next;
}

function renderResultDisplay() {
  const r = state.lastResult;
  resultDisplay.classList.remove('error', 'compact');

  if (r.error) {
    resultPrefix.textContent = 'ERR';
    resultDisplay.textContent = r.error;
    resultDisplay.classList.add('error');
    updateIndicators();
    return;
  }

  if (r.compact) {
    resultDisplay.classList.add('compact');
  }

  if (r.mode === 'CMPLX' && r.complex) {
    if (r.cmplxView === 'POLAR') {
      resultPrefix.textContent = 'r∠θ';
      resultDisplay.textContent = r.complex.formatPolar(state.angleMode, { exact: r.showExact });
    } else {
      resultPrefix.textContent = 'a+bi';
      resultDisplay.textContent = r.complex.formatRect({ exact: r.showExact });
    }
  } else if (r.dmsActive && typeof r.value === 'number') {
    resultPrefix.textContent = 'DMS';
    resultDisplay.textContent = formatDMS(r.value);
  } else {
    const useExact = r.showExact && r.exactDisplay;
    resultPrefix.textContent = r.hasExactDiff ? (useExact ? 'EXACT' : 'DEC') : '';
    resultDisplay.textContent = useExact ? r.exactDisplay : r.decimalDisplay;
  }

  updateIndicators();
}

function addToTape({ mode, expr, result }) {
  state.tape.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    mode,
    expr,
    result,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  });
  if (state.tape.length > 100) state.tape.length = 100;
  state.historyCursor = -1;
  renderTape();
  savePersistedState();
}

function renderTape() {
  tapeCount.textContent = String(state.tape.length);
  if (state.tape.length === 0) {
    tapeList.innerHTML = '<div class="tape-empty">No calculations yet. Press <strong>=</strong> or <strong>Enter</strong> to record.</div>';
    return;
  }

  tapeList.innerHTML = state.tape
    .map(
      (item, idx) => `
    <div class="tape-entry" role="listitem" data-tape-idx="${idx}">
      <div class="tape-entry-meta">
        <span class="tape-mode-tag">${escapeHtml(item.mode)}</span>
        <span>${escapeHtml(item.time)}</span>
      </div>
      <button type="button" class="tape-expr" data-reuse-expr-idx="${idx}" title="Click to reload expression">${escapeHtml(item.expr)}</button>
      <div class="tape-res-row">
        <button type="button" class="tape-res" data-reuse-idx="${idx}" title="Click to reuse result">= ${escapeHtml(item.result)}</button>
        <div class="tape-actions">
          <button type="button" class="mini-btn" data-copy-idx="${idx}" title="Copy result" aria-label="Copy result ${escapeHtml(item.result)}">Copy</button>
        </div>
      </div>
    </div>`
    )
    .join('');
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function evaluateCurrentExpression() {
  const expr = exprInput.value.trim();
  if (!expr) return;

  try {
    const res = evaluateExpression(expr, {
      mode: state.mode === 'CMPLX' ? 'CMPLX' : 'COMP',
      angleMode: state.angleMode,
      vars: state.vars,
      preferExact: true,
    });

    if (res.mode === 'CMPLX') {
      state.vars.Ans = res.complex;
      state.vars._AnsExact = null;
      const cmplxView = res.formatHint === 'POLAR' ? 'POLAR' : 'RECT';
      state.lastResult = {
        mode: 'CMPLX',
        value: res.complex,
        complex: res.complex,
        exact: null,
        exactDisplay: res.exactDisplay,
        decimalDisplay: res.decimalDisplay,
        hasExactDiff: false,
        showExact: true,
        dmsActive: false,
        cmplxView,
        compact: false,
        error: null,
      };
      state.justEvaluated = true;
      renderResultDisplay();
      addToTape({
        mode: 'CMPLX',
        expr,
        result: resultDisplay.textContent,
      });
    } else {
      state.vars.Ans = res.value;
      state.vars._AnsExact = res.exact;
      state.lastResult = {
        mode: 'COMP',
        value: res.value,
        complex: null,
        exact: res.exact,
        exactDisplay: res.exactDisplay,
        decimalDisplay: res.decimalDisplay,
        hasExactDiff: res.hasExactDiff,
        showExact: true,
        dmsActive: false,
        compact: Boolean(res.compact),
        error: null,
      };
      state.justEvaluated = true;
      renderResultDisplay();
      addToTape({
        mode: 'COMP',
        expr,
        result: res.exactDisplay,
      });
    }
    savePersistedState();
  } catch (err) {
    state.justEvaluated = false;
    state.lastResult = {
      ...state.lastResult,
      error: err.message || 'Syntax ERROR',
    };
    renderResultDisplay();
  }
}

function toggleSD() {
  const r = state.lastResult;
  if (r.error) return;
  if (r.mode === 'CMPLX' && r.complex) {
    r.cmplxView = r.cmplxView === 'RECT' ? 'POLAR' : 'RECT';
  } else {
    r.showExact = !r.showExact;
    r.dmsActive = false;
  }
  renderResultDisplay();
}

function formatEngineering(val) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 'Math ERROR';
  if (val === 0) return '0×10^0';
  const exp = Math.floor(Math.log10(Math.abs(val)));
  const engExp = Math.floor(exp / 3) * 3;
  const mant = Number((val / Math.pow(10, engExp)).toPrecision(8));
  return `${mant}×10^${engExp}`;
}

function renderContextStrip() {
  if (state.mode === 'CMPLX') {
    contextStrip.classList.remove('hidden');
    contextStrip.innerHTML = `
      <button type="button" class="ctx-chip" data-cmplx-insert="i">i</button>
      <button type="button" class="ctx-chip" data-cmplx-insert="∠">∠</button>
      <button type="button" class="ctx-chip" data-cmplx-convert="POLAR">▶r∠θ</button>
      <button type="button" class="ctx-chip" data-cmplx-convert="RECT">▶a+bi</button>
      <button type="button" class="ctx-chip" data-cmplx-insert="Arg(">Arg</button>
      <button type="button" class="ctx-chip" data-cmplx-insert="Conjg(">Conjg</button>
      <button type="button" class="ctx-chip" data-cmplx-insert="Re(">Re</button>
      <button type="button" class="ctx-chip" data-cmplx-insert="Im(">Im</button>
    `;
  } else {
    contextStrip.classList.add('hidden');
    contextStrip.innerHTML = '';
  }
}

const modePanels = createModePanelsController(modePanel, {
  getAngleMode: () => state.angleMode,
  getVars: () => state.vars,
  publishResult({ mode, expr, display, exactDisplay, decimalDisplay, compact, numericAns }) {
    if (typeof numericAns === 'number' && Number.isFinite(numericAns)) {
      state.vars.Ans = numericAns;
    }
    exprInput.value = expr;
    state.expr = expr;
    state.justEvaluated = true;
    state.lastResult = {
      mode,
      value: numericAns ?? display,
      complex: null,
      exact: null,
      exactDisplay: exactDisplay || display,
      decimalDisplay: decimalDisplay || display,
      hasExactDiff: Boolean(exactDisplay && decimalDisplay && exactDisplay !== decimalDisplay),
      showExact: false,
      dmsActive: false,
      compact: Boolean(compact),
      error: null,
    };
    renderResultDisplay();
    addToTape({ mode, expr, result: display });
  },
  publishError(expr, message) {
    exprInput.value = expr;
    state.justEvaluated = false;
    state.lastResult = { ...state.lastResult, error: message };
    renderResultDisplay();
  },
  insertConstant(val, sym) {
    switchMode('COMP');
    insertAtCursor(String(val), { allowContinuation: false });
    showToast(`Inserted ${sym} = ${val}`);
  },
});

function switchMode(newMode, subTab) {
  state.mode = newMode;
  clearModifiers();
  renderContextStrip();

  const isKeypadMode = newMode === 'COMP' || newMode === 'CMPLX';
  keypadContainer.classList.toggle('hidden', !isKeypadMode);
  modePanels.show(newMode, subTab);

  document.querySelectorAll('.mode-tile').forEach((tile) => {
    tile.classList.toggle('active', tile.dataset.mode === newMode);
  });
  updateIndicators();
}

function resetDisplayToZero() {
  exprInput.value = '';
  state.expr = '';
  state.cursorPos = 0;
  state.justEvaluated = false;
  state.lastResult = {
    mode: state.mode,
    value: 0,
    exact: null,
    exactDisplay: '0',
    decimalDisplay: '0',
    hasExactDiff: false,
    showExact: true,
    dmsActive: false,
    compact: false,
    complex: null,
    error: null,
  };
  renderResultDisplay();
}

function handleAction(action) {
  switch (action) {
    case 'SHIFT':
      state.shift = !state.shift;
      if (state.shift) state.alpha = false;
      updateIndicators();
      return;
    case 'ALPHA':
      state.alpha = !state.alpha;
      if (state.alpha) state.shift = false;
      updateIndicators();
      return;
    case 'HYP':
      state.hyp = !state.hyp;
      updateIndicators();
      return;
    case 'STO':
      state.stoMode = state.stoMode === 'STO' ? 'NONE' : 'STO';
      state.shift = false;
      state.alpha = false;
      updateIndicators();
      return;
    case 'RCL':
      state.stoMode = state.stoMode === 'RCL' ? 'NONE' : 'RCL';
      state.shift = false;
      state.alpha = false;
      updateIndicators();
      return;
    case 'MODE':
      openModeModal();
      return;
    case 'DRG': {
      const order = ['DEG', 'RAD', 'GRAD'];
      state.angleMode = order[(order.indexOf(state.angleMode) + 1) % order.length];
      clearModifiers();
      savePersistedState();
      if (state.lastResult.mode === 'CMPLX' && state.lastResult.complex && state.lastResult.cmplxView === 'POLAR') {
        renderResultDisplay();
      }
      showToast(`Angle Unit: ${state.angleMode}`);
      return;
    }
    case 'EVAL':
      clearModifiers();
      evaluateCurrentExpression();
      return;
    case 'DEL':
      clearModifiers();
      backspaceAtCursor();
      return;
    case 'AC':
      clearModifiers();
      resetDisplayToZero();
      return;
    case 'CLEAR_ALL':
      clearModifiers();
      for (const k of VAR_NAMES) state.vars[k] = 0;
      state.vars.Ans = 0;
      state.vars._AnsExact = null;
      resetDisplayToZero();
      savePersistedState();
      showToast('Memory & Display Cleared');
      return;
    case 'SD_TOGGLE':
      clearModifiers();
      toggleSD();
      return;
    case 'CMPLX_POLAR':
      clearModifiers();
      if (state.mode === 'CMPLX' && state.lastResult.complex) {
        state.lastResult.cmplxView = 'POLAR';
        renderResultDisplay();
      } else {
        insertAtCursor('▶r∠θ');
      }
      return;
    case 'CMPLX_RECT':
      clearModifiers();
      if (state.mode === 'CMPLX' && state.lastResult.complex) {
        state.lastResult.cmplxView = 'RECT';
        renderResultDisplay();
      } else {
        insertAtCursor('▶a+bi');
      }
      return;
    case 'DMS_KEY': {
      clearModifiers();
      const pos = exprInput.selectionStart ?? exprInput.value.length;
      const beforeCursor = state.justEvaluated && document.activeElement !== exprInput
        ? ''
        : exprInput.value.slice(0, pos);
      const seg = beforeCursor.split(/[+\-−×*÷/(,]/).pop() || '';
      const degCount = (seg.match(/°/g) || []).length;
      const minCount = (seg.match(/'/g) || []).length;
      const secCount = (seg.match(/"/g) || []).length;
      if (degCount > minCount) insertAtCursor("'");
      else if (minCount > secCount) insertAtCursor('"');
      else insertAtCursor('°');
      return;
    }
    case 'TOGGLE_DMS':
      clearModifiers();
      if (!state.lastResult.error && typeof state.lastResult.value === 'number') {
        state.lastResult.dmsActive = !state.lastResult.dmsActive;
        renderResultDisplay();
      }
      return;
    case 'ENG_FORMAT':
      clearModifiers();
      if (!state.lastResult.error && typeof state.lastResult.value === 'number') {
        resultPrefix.textContent = 'ENG';
        resultDisplay.textContent = formatEngineering(state.lastResult.value);
      }
      return;
    case 'M_PLUS':
    case 'M_MINUS': {
      clearModifiers();
      if (state.lastResult.error) return;
      const num = typeof state.lastResult.value === 'number' ? state.lastResult.value : Number(state.vars.Ans);
      if (Number.isFinite(num)) {
        const currentM = typeof state.vars.M === 'number' ? state.vars.M : 0;
        state.vars.M = currentM + (action === 'M_PLUS' ? num : -num);
        savePersistedState();
        updateIndicators();
        showToast(`M = ${formatDecimal(state.vars.M)}`);
      }
      return;
    }
    case 'CURSOR_LEFT':
      moveCursor(-1);
      return;
    case 'CURSOR_RIGHT':
      moveCursor(1);
      return;
    case 'HIST_PREV':
      if (state.tape.length > 0) {
        state.historyCursor = Math.min(state.tape.length - 1, state.historyCursor + 1);
        exprInput.value = state.tape[state.historyCursor].expr;
        syncExprFromInput();
      }
      return;
    case 'HIST_NEXT':
      if (state.historyCursor > 0) {
        state.historyCursor -= 1;
        exprInput.value = state.tape[state.historyCursor].expr;
        syncExprFromInput();
      } else {
        state.historyCursor = -1;
        exprInput.value = '';
        syncExprFromInput();
      }
      return;
    case 'MODE_CMPLX': switchMode('CMPLX'); return;
    case 'MODE_MATRIX': switchMode('MATRIX', 'matrix'); return;
    case 'MODE_VECTOR': switchMode('MATRIX', 'vector'); return;
    case 'MODE_EQUATION': switchMode('EQUATION'); return;
    case 'MODE_CALC':
    case 'MODE_INT': switchMode('CALCULUS', 'integral'); return;
    case 'MODE_DERIV': switchMode('CALCULUS', 'deriv'); return;
    case 'MODE_SUM': switchMode('CALCULUS', 'sum'); return;
    case 'MODE_TABLE': switchMode('CALCULUS', 'table'); return;
    case 'OPEN_BASEN': switchMode('BASEN', 'basen'); return;
    case 'OPEN_CONST': switchMode('BASEN', 'constants'); return;
    case 'OPEN_UNITS': switchMode('BASEN', 'units'); return;
    case 'OPEN_VARS': openVarModal(); return;
    default:
      return;
  }
}

function handleKeypadPress(def) {
  // Handle pending STO / RCL variable tap
  if (state.stoMode !== 'NONE' && def.alphaVar) {
    const vName = def.alphaVar;
    if (state.stoMode === 'STO') {
      if (state.lastResult.error) {
        clearModifiers();
        return;
      }
      const val = getStorableResultValue();
      state.vars[vName] = val;
      savePersistedState();
      resultPrefix.textContent = `→ ${vName}`;
      resultDisplay.textContent = formatVarValue(val);
      showToast(`Stored ${formatVarValue(val)} into ${vName}`);
    } else if (state.stoMode === 'RCL') {
      insertAtCursor(vName);
    }
    clearModifiers();
    return;
  }

  // Handle HYP + trig combinations
  if (state.hyp && (def.hyp || def.shiftHyp)) {
    const text = state.shift && def.shiftHyp ? def.shiftHyp : def.hyp;
    clearModifiers();
    insertAtCursor(text);
    return;
  }

  // Handle SHIFT
  if (state.shift) {
    if (def.shiftAction) {
      handleAction(def.shiftAction);
      return;
    }
    if (def.shiftInsert) {
      clearModifiers();
      insertAtCursor(def.shiftInsert);
      return;
    }
  }

  // Handle ALPHA
  if (state.alpha) {
    if (def.alphaAction) {
      handleAction(def.alphaAction);
      return;
    }
    if (def.alphaInsert) {
      clearModifiers();
      insertAtCursor(def.alphaInsert);
      return;
    }
    if (def.alphaVar) {
      clearModifiers();
      insertAtCursor(def.alphaVar);
      return;
    }
  }

  // Primary action or insertion
  if (def.action) {
    handleAction(def.action);
  } else if (def.insert) {
    clearModifiers();
    insertAtCursor(def.insert);
  }
}

function openModeModal() {
  if (!modeModal.open) modeModal.showModal();
}

function closeModeModal() {
  if (modeModal.open) modeModal.close();
}

function renderVarModalGrid() {
  varGrid.innerHTML = VAR_NAMES.map((k) => {
    const v = state.vars[k];
    return `
      <div class="var-card">
        <div class="var-card-head"><span>${k}</span></div>
        <div class="var-val" title="${escapeHtml(formatVarValue(v))}">${escapeHtml(formatVarValue(v))}</div>
        <div class="var-btns">
          <button type="button" data-var-sto="${k}" aria-label="Store into ${k}">STO</button>
          <button type="button" data-var-rcl="${k}" aria-label="Recall ${k}">RCL</button>
        </div>
      </div>`;
  }).join('');
}

function openVarModal() {
  renderVarModalGrid();
  if (!varModal.open) varModal.showModal();
}

function closeVarModal() {
  if (varModal.open) varModal.close();
}

function installDialogLightDismissFallback() {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function initEvents() {
  installDialogLightDismissFallback();

  // Top control cluster & D-pad
  document.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => handleAction(btn.dataset.action));
  });

  // LCD clickable badges
  btnAngleCycle.addEventListener('click', () => handleAction('DRG'));
  btnSdBadge.addEventListener('click', () => handleAction('SD_TOGGLE'));

  // Context strip (CMPLX)
  contextStrip.addEventListener('click', (e) => {
    const insBtn = e.target.closest('[data-cmplx-insert]');
    if (insBtn) {
      insertAtCursor(insBtn.dataset.cmplxInsert);
      return;
    }
    const convBtn = e.target.closest('[data-cmplx-convert]');
    if (convBtn) {
      const target = convBtn.dataset.cmplxConvert;
      const directive = target === 'POLAR' ? '▶r∠θ' : '▶a+bi';
      const trimmed = exprInput.value.trim();
      if (state.lastResult.mode === 'CMPLX' && state.lastResult.complex && (trimmed === '' || trimmed.endsWith('▶r∠θ') || trimmed.endsWith('▶a+bi'))) {
        if (trimmed) {
          exprInput.value = trimmed.replace(/▶(r∠θ|a\+bi)$/, '') + directive;
          state.expr = exprInput.value;
        }
        state.lastResult.cmplxView = target;
        renderResultDisplay();
      } else {
        exprInput.value = trimmed.replace(/▶(r∠θ|a\+bi)$/, '') + directive;
        syncExprFromInput();
        evaluateCurrentExpression();
      }
    }
  });

  // Mode modal
  document.getElementById('btn-mode-menu').addEventListener('click', openModeModal);
  document.getElementById('btn-mode-close').addEventListener('click', closeModeModal);
  modeModal.addEventListener('click', (e) => {
    const tile = e.target.closest('.mode-tile');
    if (tile) {
      switchMode(tile.dataset.mode);
      closeModeModal();
    }
  });

  // Variable modal
  document.getElementById('btn-vars').addEventListener('click', openVarModal);
  document.getElementById('btn-var-close').addEventListener('click', closeVarModal);
  document.getElementById('btn-var-clear-all').addEventListener('click', () => {
    for (const k of VAR_NAMES) state.vars[k] = 0;
    savePersistedState();
    updateIndicators();
    renderVarModalGrid();
    showToast('All variables cleared');
  });
  varModal.addEventListener('click', (e) => {
    const stoBtn = e.target.closest('[data-var-sto]');
    if (stoBtn) {
      if (state.lastResult.error) return;
      const k = stoBtn.dataset.varSto;
      const val = getStorableResultValue();
      state.vars[k] = val;
      savePersistedState();
      updateIndicators();
      renderVarModalGrid();
      showToast(`Stored ${formatVarValue(val)} → ${k}`);
    }
    const rclBtn = e.target.closest('[data-var-rcl]');
    if (rclBtn) {
      const k = rclBtn.dataset.varRcl;
      if (state.mode !== 'COMP' && state.mode !== 'CMPLX') switchMode('COMP');
      insertAtCursor(k);
      closeVarModal();
    }
  });

  // Theme toggle
  btnTheme.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    savePersistedState();
  });

  // Tape sidebar toggle
  const btnTapeToggle = document.getElementById('btn-tape-toggle');
  btnTapeToggle.setAttribute('aria-expanded', String(window.innerWidth > 920));
  const toggleTape = (force) => {
    const isMobile = window.innerWidth <= 920;
    if (isMobile) {
      const open = typeof force === 'boolean' ? force : !tapeSidebar.classList.contains('open');
      tapeSidebar.classList.toggle('open', open);
      btnTapeToggle.setAttribute('aria-expanded', String(open));
    } else {
      const collapsed = typeof force === 'boolean' ? !force : !tapeSidebar.classList.contains('collapsed');
      tapeSidebar.classList.toggle('collapsed', collapsed);
      btnTapeToggle.setAttribute('aria-expanded', String(!collapsed));
    }
  };
  btnTapeToggle.addEventListener('click', () => toggleTape());
  document.getElementById('btn-tape-close').addEventListener('click', () => toggleTape(false));

  // Tape actions
  tapeList.addEventListener('click', async (e) => {
    const reuseExpr = e.target.closest('[data-reuse-expr-idx]');
    if (reuseExpr) {
      const item = state.tape[Number(reuseExpr.dataset.reuseExprIdx)];
      if (item) {
        if (state.mode !== 'COMP' && state.mode !== 'CMPLX') switchMode('COMP');
        exprInput.value = item.expr;
        syncExprFromInput();
        exprInput.focus();
        showToast('Expression loaded');
      }
      return;
    }
    const reuse = e.target.closest('[data-reuse-idx]');
    if (reuse) {
      const item = state.tape[Number(reuse.dataset.reuseIdx)];
      if (item) {
        if (state.mode !== 'COMP' && state.mode !== 'CMPLX') switchMode('COMP');
        insertAtCursor(item.result, { allowContinuation: false });
        showToast('Result inserted');
      }
      return;
    }
    const copyBtn = e.target.closest('[data-copy-idx]');
    if (copyBtn) {
      const item = state.tape[Number(copyBtn.dataset.copyIdx)];
      if (item && navigator.clipboard) {
        try {
          await navigator.clipboard.writeText(item.result);
          showToast('Copied to clipboard');
        } catch {
          showToast('Copy failed');
        }
      }
    }
  });

  document.getElementById('btn-clear-tape').addEventListener('click', () => {
    state.tape = [];
    renderTape();
    savePersistedState();
    showToast('Tape cleared');
  });

  document.getElementById('btn-export-txt').addEventListener('click', () => {
    const lines = state.tape
      .slice()
      .reverse()
      .map((t) => `[${t.time}] (${t.mode}) ${t.expr} = ${t.result}`);
    downloadFile('classwiz-tape.txt', lines.join('\n') || 'Empty tape', 'text/plain;charset=utf-8');
    showToast('Exported classwiz-tape.txt');
  });

  document.getElementById('btn-export-csv').addEventListener('click', () => {
    const header = 'Time,Mode,Expression,Result';
    const rows = state.tape
      .slice()
      .reverse()
      .map((t) =>
        [t.time, t.mode, t.expr, t.result]
          .map((col) => `"${String(col).replace(/"/g, '""')}"`)
          .join(',')
      );
    downloadFile('classwiz-tape.csv', [header, ...rows].join('\n'), 'text/csv;charset=utf-8');
    showToast('Exported classwiz-tape.csv');
  });

  // LCD expression input direct keyboard
  exprInput.addEventListener('input', syncExprFromInput);
  exprInput.addEventListener('mousedown', () => { state.justEvaluated = false; });
  exprInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      evaluateCurrentExpression();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handleAction('AC');
    }
  });

  // Global laptop physical keyboard support
  document.addEventListener('keydown', (e) => {
    // Let native <dialog> handle Escape and keep background inert while open
    if (modeModal.open || varModal.open) return;

    if (e.key === 'Escape') {
      handleAction('AC');
      return;
    }

    const active = document.activeElement;
    const isFormInput =
      active &&
      (active.tagName === 'INPUT' || active.tagName === 'SELECT' || active.tagName === 'TEXTAREA');

    // When user is typing inside Mode Panel inputs or directly inside LCD input, do not hijack
    if (isFormInput) return;
    if (state.mode !== 'COMP' && state.mode !== 'CMPLX') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const k = e.key;
    if (/^[0-9.()^+,!%|]$/.test(k)) {
      e.preventDefault();
      insertAtCursor(k);
    } else if (k === '*') {
      e.preventDefault();
      insertAtCursor('×');
    } else if (k === '/') {
      e.preventDefault();
      insertAtCursor('÷');
    } else if (k === '-') {
      e.preventDefault();
      insertAtCursor('−');
    } else if (k === 'Enter' || k === '=') {
      e.preventDefault();
      evaluateCurrentExpression();
    } else if (k === 'Backspace') {
      e.preventDefault();
      backspaceAtCursor();
    } else if (k === 's') {
      e.preventDefault();
      insertAtCursor('sin(');
    } else if (k === 'c') {
      e.preventDefault();
      insertAtCursor('cos(');
    } else if (k === 't') {
      e.preventDefault();
      insertAtCursor('tan(');
    } else if (k === 'p') {
      e.preventDefault();
      insertAtCursor('π');
    } else if (k === 'r') {
      e.preventDefault();
      insertAtCursor('√(');
    } else if (k === 'l') {
      e.preventDefault();
      insertAtCursor('ln(');
    } else if (k === 'g') {
      e.preventDefault();
      insertAtCursor('log(');
    } else if (k === 'i' && state.mode === 'CMPLX') {
      e.preventDefault();
      insertAtCursor('i');
    }
  });
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').catch(() => {
        // Offline SW optional in restricted contexts
      });
    });
  }
}

// Bootstrap
loadPersistedState();
applyTheme();
renderKeypad(sciGrid, numGrid, handleKeypadPress);
initEvents();
renderTape();
updateIndicators();
renderResultDisplay();
registerServiceWorker();
