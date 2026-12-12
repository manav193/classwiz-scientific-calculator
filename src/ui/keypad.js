/**
 * Casio fx-991EX ClassWiz-inspired Keypad Layout & Renderer.
 */

export const SCI_KEYS = [
  { id: 'abs', label: 'Abs', insert: 'abs(', shift: 'Pol(', shiftInsert: 'Pol(', alpha: 'A', alphaVar: 'A' },
  { id: 'x3', label: 'x³', insert: '³', shift: '³√', shiftInsert: '³√(', alpha: 'B', alphaVar: 'B' },
  { id: 'inv', label: 'x⁻¹', insert: '⁻¹', shift: 'x!', shiftInsert: '!', alpha: 'C', alphaVar: 'C' },
  { id: 'logbase', label: 'logₙ', insert: 'logBase(', shift: 'Σ', shiftAction: 'MODE_CALC', alpha: 'D', alphaVar: 'D' },
  { id: 'frac', label: 'a/b', insert: '/', shift: 'd/dx', shiftAction: 'MODE_DERIV', alpha: 'E', alphaVar: 'E' },
  { id: 'sqrt', label: '√■', insert: '√(', shift: '³√■', shiftInsert: '³√(', alpha: 'F', alphaVar: 'F' },

  { id: 'sq', label: 'x²', insert: '²', shift: 'x³', shiftInsert: '³', alpha: 'X', alphaVar: 'X' },
  { id: 'pow', label: 'xⁿ', insert: '^', shift: 'ⁿ√', shiftInsert: 'ⁿ√', alpha: 'Y', alphaVar: 'Y' },
  { id: 'log', label: 'log', insert: 'log(', shift: '10ˣ', shiftInsert: '10^(', alpha: 'M', alphaVar: 'M' },
  { id: 'ln', label: 'ln', insert: 'ln(', shift: 'eˣ', shiftInsert: 'exp(', alpha: 'e', alphaInsert: 'e' },
  { id: 'neg', label: '(-)', insert: '-', shift: '∠', shiftInsert: '∠', alpha: 'i', alphaInsert: 'i' },
  { id: 'dms', label: '° ′ ″', action: 'DMS_KEY', shift: '◀DMS', shiftAction: 'TOGGLE_DMS', alpha: 'π', alphaInsert: 'π' },

  { id: 'hyp', label: 'hyp', action: 'HYP', shift: 'nPr', shiftInsert: ' nPr ', alpha: 'Re(', alphaInsert: 'Re(' },
  { id: 'sin', label: 'sin', insert: 'sin(', shift: 'sin⁻¹', shiftInsert: 'sin⁻¹(', hyp: 'sinh(', shiftHyp: 'sinh⁻¹(', alpha: 'Im(', alphaInsert: 'Im(' },
  { id: 'cos', label: 'cos', insert: 'cos(', shift: 'cos⁻¹', shiftInsert: 'cos⁻¹(', hyp: 'cosh(', shiftHyp: 'cosh⁻¹(', alpha: 'Arg(', alphaInsert: 'Arg(' },
  { id: 'tan', label: 'tan', insert: 'tan(', shift: 'tan⁻¹', shiftInsert: 'tan⁻¹(', hyp: 'tanh(', shiftHyp: 'tanh⁻¹(', alpha: 'Conjg(', alphaInsert: 'Conjg(' },
  { id: 'sto', label: 'STO', action: 'STO', shift: 'RCL', shiftAction: 'RCL', alpha: 'VAR', alphaAction: 'OPEN_VARS' },
  { id: 'ncr', label: 'nCr', insert: ' nCr ', shift: 'nPr', shiftInsert: ' nPr ', alpha: ',', alphaInsert: ',' },

  { id: 'lparen', label: '(', insert: '(', shift: '∫dx', shiftAction: 'MODE_INT', alpha: 'X', alphaVar: 'X' },
  { id: 'rparen', label: ')', insert: ')', shift: 'x', shiftInsert: 'x', alpha: 'Y', alphaVar: 'Y' },
  { id: 'sd', label: 'S⇔D', action: 'SD_TOGGLE', className: 'key-sd', shift: '▶r∠θ', shiftAction: 'CMPLX_POLAR', alpha: '▶a+bi', alphaAction: 'CMPLX_RECT' },
  { id: 'mplus', label: 'M+', action: 'M_PLUS', shift: 'M-', shiftAction: 'M_MINUS', alpha: 'M', alphaVar: 'M' },
  { id: 'const', label: 'CONST', action: 'OPEN_CONST', shift: 'CONV', shiftAction: 'OPEN_UNITS', alpha: 'BASE', alphaAction: 'OPEN_BASEN' },
  { id: 'eng', label: 'ENG', action: 'ENG_FORMAT', shift: 'i', shiftInsert: 'i', alpha: '∠', alphaInsert: '∠' },
];

export const NUM_KEYS = [
  { id: 'n7', label: '7', insert: '7', className: 'key-num', shift: 'CONST', shiftAction: 'OPEN_CONST' },
  { id: 'n8', label: '8', insert: '8', className: 'key-num', shift: 'CONV', shiftAction: 'OPEN_UNITS' },
  { id: 'n9', label: '9', insert: '9', className: 'key-num', shift: 'CLR', shiftAction: 'CLEAR_ALL' },
  { id: 'del', label: 'DEL', action: 'DEL', className: 'key-danger', shift: 'INS', shiftAction: 'CURSOR_RIGHT' },
  { id: 'ac', label: 'AC', action: 'AC', className: 'key-danger', shift: 'OFF', shiftAction: 'AC' },

  { id: 'n4', label: '4', insert: '4', className: 'key-num', shift: 'MATRIX', shiftAction: 'MODE_MATRIX' },
  { id: 'n5', label: '5', insert: '5', className: 'key-num', shift: 'VECTOR', shiftAction: 'MODE_VECTOR' },
  { id: 'n6', label: '6', insert: '6', className: 'key-num', shift: 'EQUA', shiftAction: 'MODE_EQUATION' },
  { id: 'mul', label: '×', insert: '×', className: 'key-op', shift: 'nPr', shiftInsert: ' nPr ' },
  { id: 'div', label: '÷', insert: '÷', className: 'key-op', shift: 'nCr', shiftInsert: ' nCr ' },

  { id: 'n1', label: '1', insert: '1', className: 'key-num', shift: 'BASE', shiftAction: 'OPEN_BASEN' },
  { id: 'n2', label: '2', insert: '2', className: 'key-num', shift: 'CMPLX', shiftAction: 'MODE_CMPLX' },
  { id: 'n3', label: '3', insert: '3', className: 'key-num', shift: 'TABLE', shiftAction: 'MODE_TABLE' },
  { id: 'add', label: '+', insert: '+', className: 'key-op', shift: 'Pol(', shiftInsert: 'Pol(' },
  { id: 'sub', label: '−', insert: '−', className: 'key-op', shift: 'Rec(', shiftInsert: 'Rec(' },

  { id: 'n0', label: '0', insert: '0', className: 'key-num', shift: 'Rnd', shiftInsert: 'round(' },
  { id: 'dot', label: '.', insert: '.', className: 'key-num', shift: 'Ran#', shiftInsert: 'Ran#' },
  { id: 'exp10', label: '×10ˣ', insert: '×10^', className: 'key-num', shift: 'π', shiftInsert: 'π', alpha: 'e', alphaInsert: 'e' },
  { id: 'ans', label: 'Ans', insert: 'Ans', className: 'key-op', shift: '%', shiftInsert: '%' },
  { id: 'eq', label: '=', action: 'EVAL', className: 'key-equals', shift: '≈', shiftAction: 'SD_TOGGLE' },
];

function createKeyButton(def) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `key ${def.className || 'key-sci'}`;
  btn.dataset.keyId = def.id;
  btn.setAttribute('aria-label', def.label);

  if (def.shift) {
    const s = document.createElement('span');
    s.className = 'sub-shift';
    s.textContent = def.shift;
    btn.appendChild(s);
  }
  if (def.alpha) {
    const a = document.createElement('span');
    a.className = 'sub-alpha';
    a.textContent = def.alpha;
    btn.appendChild(a);
  }
  const main = document.createElement('span');
  main.className = 'main-label';
  main.textContent = def.label;
  btn.appendChild(main);

  return btn;
}

export function renderKeypad(sciEl, numEl, onKeyPress) {
  sciEl.innerHTML = '';
  numEl.innerHTML = '';

  const allDefs = new Map();
  for (const k of SCI_KEYS) {
    allDefs.set(k.id, k);
    sciEl.appendChild(createKeyButton(k));
  }
  for (const k of NUM_KEYS) {
    allDefs.set(k.id, k);
    numEl.appendChild(createKeyButton(k));
  }

  const handleClick = (e) => {
    const btn = e.target.closest('button.key');
    if (!btn) return;
    const def = allDefs.get(btn.dataset.keyId);
    if (def) onKeyPress(def);
  };

  sciEl.addEventListener('click', handleClick);
  numEl.addEventListener('click', handleClick);
}
