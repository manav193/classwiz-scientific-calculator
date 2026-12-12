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

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved.theme === 'light' || saved.theme === 'dark') state.theme = saved.theme;
    if (['DEG', 'RAD', 'GRAD'].includes(saved.angleMode)) state.angleMode = saved.angleMode;
    if (saved.vars) {
      for (const k of VAR_NAMES) {
        if (typeof saved.vars[k] === 'number' && Number.isFinite(saved.vars[k])) {
          state.vars[k] = saved.vars[k];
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
    for (const k of VAR_NAMES) cleanVars[k] = state.vars[k];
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
  indMem.classList.toggle('active', Math.abs(state.vars.M) > 1e-15);

  const shiftBtn = document.querySelector('[data-action="SHIFT"]');
  const alphaBtn = document.querySelector('[data-action="ALPHA"]');
  if (shiftBtn) shiftBtn.classList.toggle('active-mod', state.shift);
  if (alphaBtn) alphaBtn.classList.toggle('active-mod', state.alpha);

  btnSdBadge.classList.toggle('active', Boolean(state.lastResult.showExact && state.lastResult.hasExactDiff));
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
}

function insertAtCursor(text) {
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
        <span class="tape-mode-tag">${item.mode}</span>
        <span>${item.time}</span>
      </div>
      <div class="tape-expr">${escapeHtml(item.expr)}</div>
      <div class="tape-res-row">
        <div class="tape-res" data-reuse-idx="${idx}" title="Click to reuse result">= ${escapeHtml(item.result)}</div>
        <div class="tape-actions">
          <button type="button" class="mini-btn" data-copy-idx="${idx}" title="Copy result">Copy</button>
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
    .replace(/>/g, '&gt;');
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
        error: null,
      };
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
        error: null,
      };
      renderResultDisplay();
      addToTape({
        mode: 'COMP',
        expr,
        result: res.exactDisplay,
      });
    }
    savePersistedState();
  } catch (err) {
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
    state.lastResult = { ...state.lastResult, error: message };
    renderResultDisplay();
  },
  insertConstant(val, sym) {
    switchMode('COMP');
    insertAtCursor(String(val));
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
      exprInput.value = '';
      state.expr = '';
      state.lastResult = {
        mode: state.mode,
        value: 0,
        exact: null,
        exactDisplay: '0',
        decimalDisplay: '0',
        hasExactDiff: false,
        showExact: true,
        dmsActive: false,
        complex: null,
        error: null,
      };
      renderResultDisplay();
      return;
    case 'CLEAR_ALL':
      clearModifiers();
      exprInput.value = '';
      state.expr = '';
      for (const k of VAR_NAMES) state.vars[k] = 0;
      state.vars.Ans = 0;
      state.vars._AnsExact = null;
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
      const val = exprInput.value;
      const degCount = (val.match(/°/g) || []).length;
      const minCount = (val.match(/'/g) || []).length;
      if (degCount > minCount) insertAtCursor("'");
      else if (minCount > (val.match(/"/g) || []).length) insertAtCursor('"');
      else insertAtCursor('°');
      return;
    }
    case 'TOGGLE_DMS':
      clearModifiers();
      if (typeof state.lastResult.value === 'number') {
        state.lastResult.dmsActive = !state.lastResult.dmsActive;
        renderResultDisplay();
      }
      return;
    case 'ENG_FORMAT':
      clearModifiers();
      if (typeof state.lastResult.value === 'number') {
        resultPrefix.textContent = 'ENG';
        resultDisplay.textContent = formatEngineering(state.lastResult.value);
      }
      return;
    case 'M_PLUS':
    case 'M_MINUS': {
      clearModifiers();
      const num = typeof state.lastResult.value === 'number' ? state.lastResult.value : Number(state.vars.Ans);
      if (Number.isFinite(num)) {
        state.vars.M += action === 'M_PLUS' ? num : -num;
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
      const val = typeof state.lastResult.value === 'number' ? state.lastResult.value : Number(state.vars.Ans) || 0;
      state.vars[vName] = val;
      savePersistedState();
      resultPrefix.textContent = `→ ${vName}`;
      resultDisplay.textContent = formatDecimal(val);
      showToast(`Stored ${formatDecimal(val)} into ${vName}`);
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
  modeModal.classList.remove('hidden');
}

function closeModeModal() {
  modeModal.classList.add('hidden');
}

function openVarModal() {
  varGrid.innerHTML = VAR_NAMES.map((k) => {
    const v = state.vars[k];
    return `
      <div class="var-card">
        <div class="var-card-head"><span>${k}</span></div>
        <div class="var-val">${formatDecimal(v)}</div>
        <div class="var-btns">
          <button type="button" data-var-sto="${k}">STO</button>
          <button type="button" data-var-rcl="${k}">RCL</button>
        </div>
      </div>`;
  }).join('');
  varModal.classList.remove('hidden');
}

function closeVarModal() {
  varModal.classList.add('hidden');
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
          syncExprFromInput();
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
    if (e.target === modeModal) closeModeModal();
    const tile = e.target.closest('.mode-tile');
    if (tile) {
      switchMode(tile.dataset.mode);
      closeModeModal();
    }
  });

  // Variable modal
  document.getElementById('btn-vars').addEventListener('click', openVarModal);
  document.getElementById('btn-var-close').addEventListener('click', closeVarModal);
  varModal.addEventListener('click', (e) => {
    if (e.target === varModal) closeVarModal();
    const stoBtn = e.target.closest('[data-var-sto]');
    if (stoBtn) {
      const k = stoBtn.dataset.varSto;
      const val = typeof state.lastResult.value === 'number' ? state.lastResult.value : Number(state.vars.Ans) || 0;
      state.vars[k] = val;
      savePersistedState();
      updateIndicators();
      openVarModal();
      showToast(`Stored ${formatDecimal(val)} → ${k}`);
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
  document.getElementById('btn-theme').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    savePersistedState();
  });

  // Tape sidebar toggle
  const btnTapeToggle = document.getElementById('btn-tape-toggle');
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
    const reuse = e.target.closest('[data-reuse-idx]');
    if (reuse) {
      const item = state.tape[Number(reuse.dataset.reuseIdx)];
      if (item) {
        if (state.mode !== 'COMP' && state.mode !== 'CMPLX') switchMode('COMP');
        insertAtCursor(item.result);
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
  });

  document.getElementById('btn-export-txt').addEventListener('click', () => {
    const lines = state.tape
      .slice()
      .reverse()
      .map((t) => `[${t.time}] (${t.mode}) ${t.expr} = ${t.result}`);
    downloadFile('classwiz-tape.txt', lines.join('\n') || 'Empty tape', 'text/plain;charset=utf-8');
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
  });

  // LCD expression input direct keyboard
  exprInput.addEventListener('input', syncExprFromInput);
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
    if (e.key === 'Escape') {
      if (!modeModal.classList.contains('hidden')) { closeModeModal(); return; }
      if (!varModal.classList.contains('hidden')) { closeVarModal(); return; }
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
    if (/^[0-9.()^+,!%]$/.test(k)) {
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
