/**
 * Mode 6 — Base-N (DEC / HEX / BIN / OCT), CODATA Scientific Constants, & Unit Conversions.
 */

export const BASE_RADIX = {
  DEC: 10,
  HEX: 16,
  BIN: 2,
  OCT: 8,
};

/**
 * Format a 32-bit signed integer in the target Base-N mode (matching ClassWiz 32-bit two's complement).
 */
export function formatBaseN(intVal, base = 'DEC') {
  const i32 = intVal | 0;
  if (base === 'DEC') return String(i32);
  const u32 = i32 >>> 0;
  if (base === 'HEX') return u32.toString(16).toUpperCase();
  if (base === 'BIN') return u32.toString(2);
  if (base === 'OCT') return u32.toString(8);
  throw new Error('Invalid base');
}

export function parseBaseNLiteral(str, base = 'DEC') {
  const clean = String(str).trim().toUpperCase();
  const radix = BASE_RADIX[base];
  if (!radix) throw new Error('Invalid base');
  const validators = {
    DEC: /^-?[0-9]+$/,
    HEX: /^[0-9A-F]+$/,
    BIN: /^[01]+$/,
    OCT: /^[0-7]+$/,
  };
  if (!validators[base].test(clean)) throw new Error('Syntax ERROR');
  const parsed = parseInt(clean, radix);
  if (!Number.isFinite(parsed)) throw new Error('Math ERROR');
  return parsed | 0;
}

/**
 * Evaluate a Base-N expression with +, -, *, /, AND, OR, XOR, XNOR, NOT, NEG, <<, >>.
 */
export function evaluateBaseN(expr, base = 'DEC') {
  const s = String(expr || '').trim().toUpperCase();
  if (!s) throw new Error('Syntax ERROR');

  // Tokenize Base-N expression
  const tokens = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '(') { tokens.push({ type: 'LP' }); i++; continue; }
    if (ch === ')') { tokens.push({ type: 'RP' }); i++; continue; }
    if (ch === '+' || ch === '-' || ch === '−') { tokens.push({ type: 'OP', value: ch === '+' ? '+' : '-' }); i++; continue; }
    if (ch === '*' || ch === '×') { tokens.push({ type: 'OP', value: '*' }); i++; continue; }
    if (ch === '/' || ch === '÷') { tokens.push({ type: 'OP', value: '/' }); i++; continue; }
    if (s.startsWith('<<', i)) { tokens.push({ type: 'OP', value: 'SHL' }); i += 2; continue; }
    if (s.startsWith('>>', i)) { tokens.push({ type: 'OP', value: 'SHR' }); i += 2; continue; }

    // Operators or hex/dec/bin/oct literals
    if (/[0-9A-Z]/.test(ch)) {
      let word = '';
      while (i < s.length && /[0-9A-Z]/.test(s[i])) word += s[i++];
      if (['AND', 'OR', 'XOR', 'XNOR', 'NOT', 'NEG'].includes(word)) {
        tokens.push({ type: 'KW', value: word });
      } else {
        // Explicit prefix support: 0X (hex), 0O (oct), and 0B (bin when not in HEX where 0B... is valid hex)
        if (word.startsWith('0X') && word.length > 2) {
          tokens.push({ type: 'NUM', value: parseBaseNLiteral(word.slice(2), 'HEX') });
        } else if (word.startsWith('0O') && word.length > 2) {
          tokens.push({ type: 'NUM', value: parseBaseNLiteral(word.slice(2), 'OCT') });
        } else if (base !== 'HEX' && word.startsWith('0B') && word.length > 2) {
          tokens.push({ type: 'NUM', value: parseBaseNLiteral(word.slice(2), 'BIN') });
        } else {
          tokens.push({ type: 'NUM', value: parseBaseNLiteral(word, base) });
        }
      }
      continue;
    }
    throw new Error('Syntax ERROR');
  }

  let pos = 0;
  const peek = () => tokens[pos] || null;
  const consume = () => tokens[pos++];

  function parseOr() {
    let left = parseXor();
    while (peek() && peek().type === 'KW' && peek().value === 'OR') {
      consume();
      left = (left | parseXor()) | 0;
    }
    return left;
  }

  function parseXor() {
    let left = parseAnd();
    while (peek() && peek().type === 'KW' && (peek().value === 'XOR' || peek().value === 'XNOR')) {
      const op = consume().value;
      const right = parseAnd();
      left = op === 'XOR' ? (left ^ right) | 0 : (~(left ^ right)) | 0;
    }
    return left;
  }

  function parseAnd() {
    let left = parseShift();
    while (peek() && peek().type === 'KW' && peek().value === 'AND') {
      consume();
      left = (left & parseShift()) | 0;
    }
    return left;
  }

  function parseShift() {
    let left = parseAdd();
    while (peek() && peek().type === 'OP' && (peek().value === 'SHL' || peek().value === 'SHR')) {
      const op = consume().value;
      const right = parseAdd();
      left = op === 'SHL' ? (left << right) | 0 : (left >> right) | 0;
    }
    return left;
  }

  function parseAdd() {
    let left = parseMul();
    while (peek() && peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseMul();
      left = op === '+' ? (left + right) | 0 : (left - right) | 0;
    }
    return left;
  }

  function parseMul() {
    let left = parseUnary();
    while (peek() && peek().type === 'OP' && (peek().value === '*' || peek().value === '/')) {
      const op = consume().value;
      const right = parseUnary();
      if (op === '/') {
        if (right === 0) throw new Error('Math ERROR');
        left = Math.trunc(left / right) | 0;
      } else {
        left = Math.imul(left, right);
      }
    }
    return left;
  }

  function parseUnary() {
    const tok = peek();
    if (tok && tok.type === 'KW' && (tok.value === 'NOT' || tok.value === 'NEG')) {
      consume();
      const v = parseUnary();
      return tok.value === 'NOT' ? (~v) | 0 : (-v) | 0;
    }
    if (tok && tok.type === 'OP' && (tok.value === '-' || tok.value === '+')) {
      consume();
      const v = parseUnary();
      return tok.value === '-' ? (-v) | 0 : v | 0;
    }
    return parsePrim();
  }

  function parsePrim() {
    const tok = peek();
    if (!tok) throw new Error('Syntax ERROR');
    if (tok.type === 'NUM') { consume(); return tok.value; }
    if (tok.type === 'LP') {
      consume();
      const val = parseOr();
      if (peek() && peek().type === 'RP') consume();
      return val;
    }
    throw new Error('Syntax ERROR');
  }

  const val = parseOr();
  if (pos < tokens.length) throw new Error('Syntax ERROR');
  return {
    int32: val | 0,
    DEC: formatBaseN(val, 'DEC'),
    HEX: formatBaseN(val, 'HEX'),
    BIN: formatBaseN(val, 'BIN'),
    OCT: formatBaseN(val, 'OCT'),
  };
}

/**
 * 44 Authentic CODATA Scientific Constants (matching & expanding Casio fx-991EX ClassWiz constants).
 */
export const CODATA_CONSTANTS = [
  { id: '01', symbol: 'mp', name: 'Proton mass', value: 1.67262192369e-27, unit: 'kg', cat: 'Atomic' },
  { id: '02', symbol: 'mn', name: 'Neutron mass', value: 1.67492749804e-27, unit: 'kg', cat: 'Atomic' },
  { id: '03', symbol: 'me', name: 'Electron mass', value: 9.1093837015e-31, unit: 'kg', cat: 'Atomic' },
  { id: '04', symbol: 'mμ', name: 'Muon mass', value: 1.883531627e-28, unit: 'kg', cat: 'Atomic' },
  { id: '05', symbol: 'a0', name: 'Bohr radius', value: 5.29177210903e-11, unit: 'm', cat: 'Atomic' },
  { id: '06', symbol: 'h', name: 'Planck constant', value: 6.62607015e-34, unit: 'J·s', cat: 'Universal' },
  { id: '07', symbol: 'μN', name: 'Nuclear magneton', value: 5.0507837461e-27, unit: 'J/T', cat: 'Electromagnetic' },
  { id: '08', symbol: 'μB', name: 'Bohr magneton', value: 9.2740100783e-24, unit: 'J/T', cat: 'Electromagnetic' },
  { id: '09', symbol: 'ħ', name: 'Reduced Planck constant', value: 1.054571817e-34, unit: 'J·s', cat: 'Universal' },
  { id: '10', symbol: 'α', name: 'Fine-structure constant', value: 7.2973525693e-3, unit: '1', cat: 'Atomic' },
  { id: '11', symbol: 're', name: 'Classical electron radius', value: 2.8179403262e-15, unit: 'm', cat: 'Atomic' },
  { id: '12', symbol: 'λC', name: 'Compton wavelength', value: 2.42631023867e-12, unit: 'm', cat: 'Atomic' },
  { id: '13', symbol: 'γp', name: 'Proton gyromagnetic ratio', value: 2.6752218744e8, unit: 'rad/(s·T)', cat: 'Atomic' },
  { id: '14', symbol: 'λCp', name: 'Proton Compton wavelength', value: 1.32140985539e-15, unit: 'm', cat: 'Atomic' },
  { id: '15', symbol: 'λCn', name: 'Neutron Compton wavelength', value: 1.31959090581e-15, unit: 'm', cat: 'Atomic' },
  { id: '16', symbol: 'R∞', name: 'Rydberg constant', value: 10973731.56816, unit: 'm⁻¹', cat: 'Atomic' },
  { id: '17', symbol: 'u', name: 'Atomic mass constant', value: 1.6605390666e-27, unit: 'kg', cat: 'Physico-Chem' },
  { id: '18', symbol: 'μp', name: 'Proton magnetic moment', value: 1.41060679736e-26, unit: 'J/T', cat: 'Atomic' },
  { id: '19', symbol: 'μe', name: 'Electron magnetic moment', value: -9.2847647043e-24, unit: 'J/T', cat: 'Atomic' },
  { id: '20', symbol: 'μn', name: 'Neutron magnetic moment', value: -9.6623651e-27, unit: 'J/T', cat: 'Atomic' },
  { id: '21', symbol: 'μμ', name: 'Muon magnetic moment', value: -4.4904483e-26, unit: 'J/T', cat: 'Atomic' },
  { id: '22', symbol: 'F', name: 'Faraday constant', value: 96485.33212, unit: 'C/mol', cat: 'Physico-Chem' },
  { id: '23', symbol: 'e', name: 'Elementary charge', value: 1.602176634e-19, unit: 'C', cat: 'Electromagnetic' },
  { id: '24', symbol: 'NA', name: 'Avogadro constant', value: 6.02214076e23, unit: 'mol⁻¹', cat: 'Physico-Chem' },
  { id: '25', symbol: 'kB', name: 'Boltzmann constant', value: 1.380649e-23, unit: 'J/K', cat: 'Physico-Chem' },
  { id: '26', symbol: 'Vm', name: 'Molar volume of ideal gas (STP)', value: 2.241396954e-2, unit: 'm³/mol', cat: 'Physico-Chem' },
  { id: '27', symbol: 'R', name: 'Molar gas constant', value: 8.314462618, unit: 'J/(mol·K)', cat: 'Physico-Chem' },
  { id: '28', symbol: 'c', name: 'Speed of light in vacuum', value: 299792458, unit: 'm/s', cat: 'Universal' },
  { id: '29', symbol: 'c1', name: 'First radiation constant', value: 3.741771852e-16, unit: 'W·m²', cat: 'Physico-Chem' },
  { id: '30', symbol: 'c2', name: 'Second radiation constant', value: 1.438776877e-2, unit: 'm·K', cat: 'Physico-Chem' },
  { id: '31', symbol: 'σ', name: 'Stefan-Boltzmann constant', value: 5.670374419e-8, unit: 'W/(m²·K⁴)', cat: 'Physico-Chem' },
  { id: '32', symbol: 'ε0', name: 'Vacuum electric permittivity', value: 8.8541878128e-12, unit: 'F/m', cat: 'Electromagnetic' },
  { id: '33', symbol: 'μ0', name: 'Vacuum magnetic permeability', value: 1.25663706212e-6, unit: 'N/A²', cat: 'Electromagnetic' },
  { id: '34', symbol: 'Φ0', name: 'Magnetic flux quantum', value: 2.067833848e-15, unit: 'Wb', cat: 'Electromagnetic' },
  { id: '35', symbol: 'g', name: 'Standard acceleration of gravity', value: 9.80665, unit: 'm/s²', cat: 'Adopted' },
  { id: '36', symbol: 'G0', name: 'Conductance quantum', value: 7.748091729e-5, unit: 'S', cat: 'Electromagnetic' },
  { id: '37', symbol: 'Z0', name: 'Characteristic impedance of vacuum', value: 376.730313668, unit: 'Ω', cat: 'Electromagnetic' },
  { id: '38', symbol: 't0', name: 'Celsius temperature offset', value: 273.15, unit: 'K', cat: 'Adopted' },
  { id: '39', symbol: 'G', name: 'Newtonian constant of gravitation', value: 6.6743e-11, unit: 'm³/(kg·s²)', cat: 'Universal' },
  { id: '40', symbol: 'atm', name: 'Standard atmosphere', value: 101325, unit: 'Pa', cat: 'Adopted' },
  { id: '41', symbol: 'KJ', name: 'Josephson constant', value: 4.835978484e14, unit: 'Hz/V', cat: 'Electromagnetic' },
  { id: '42', symbol: 'RK', name: 'von Klitzing constant', value: 25812.80745, unit: 'Ω', cat: 'Electromagnetic' },
  { id: '43', symbol: 'eV', name: 'Electron volt', value: 1.602176634e-19, unit: 'J', cat: 'Adopted' },
  { id: '44', symbol: 'AU', name: 'Astronomical unit', value: 1.495978707e11, unit: 'm', cat: 'Astro' },
];

/**
 * Engineering unit conversion catalog.
 */
export const UNIT_CATEGORIES = {
  Length: {
    base: 'm',
    units: {
      m: { label: 'Meter (m)', factor: 1 },
      km: { label: 'Kilometer (km)', factor: 1000 },
      cm: { label: 'Centimeter (cm)', factor: 0.01 },
      mm: { label: 'Millimeter (mm)', factor: 0.001 },
      μm: { label: 'Micrometer (μm)', factor: 1e-6 },
      nm: { label: 'Nanometer (nm)', factor: 1e-9 },
      in: { label: 'Inch (in)', factor: 0.0254 },
      ft: { label: 'Foot (ft)', factor: 0.3048 },
      yd: { label: 'Yard (yd)', factor: 0.9144 },
      mi: { label: 'Mile (mi)', factor: 1609.344 },
      nmi: { label: 'Nautical Mile (nmi)', factor: 1852 },
    },
  },
  Mass: {
    base: 'kg',
    units: {
      kg: { label: 'Kilogram (kg)', factor: 1 },
      g: { label: 'Gram (g)', factor: 0.001 },
      mg: { label: 'Milligram (mg)', factor: 1e-6 },
      t: { label: 'Metric Ton (t)', factor: 1000 },
      lb: { label: 'Pound (lb)', factor: 0.45359237 },
      oz: { label: 'Ounce (oz)', factor: 0.028349523125 },
      slug: { label: 'Slug', factor: 14.593902937 },
    },
  },
  Temperature: {
    special: true,
    units: {
      C: { label: 'Celsius (°C)' },
      F: { label: 'Fahrenheit (°F)' },
      K: { label: 'Kelvin (K)' },
    },
  },
  Pressure: {
    base: 'Pa',
    units: {
      Pa: { label: 'Pascal (Pa)', factor: 1 },
      kPa: { label: 'Kilopascal (kPa)', factor: 1000 },
      MPa: { label: 'Megapascal (MPa)', factor: 1e6 },
      bar: { label: 'Bar', factor: 1e5 },
      atm: { label: 'Atmosphere (atm)', factor: 101325 },
      psi: { label: 'PSI (lbf/in²)', factor: 6894.757293168 },
      mmHg: { label: 'mmHg / Torr', factor: 133.322387415 },
    },
  },
  Energy: {
    base: 'J',
    units: {
      J: { label: 'Joule (J)', factor: 1 },
      kJ: { label: 'Kilojoule (kJ)', factor: 1000 },
      cal: { label: 'Calorie (cal)', factor: 4.184 },
      kcal: { label: 'Kilocalorie (kcal)', factor: 4184 },
      Wh: { label: 'Watt-hour (Wh)', factor: 3600 },
      kWh: { label: 'Kilowatt-hour (kWh)', factor: 3.6e6 },
      eV: { label: 'Electronvolt (eV)', factor: 1.602176634e-19 },
      BTU: { label: 'BTU (IT)', factor: 1055.05585262 },
    },
  },
  Power: {
    base: 'W',
    units: {
      W: { label: 'Watt (W)', factor: 1 },
      kW: { label: 'Kilowatt (kW)', factor: 1000 },
      MW: { label: 'Megawatt (MW)', factor: 1e6 },
      hp: { label: 'Horsepower (mech)', factor: 745.699871582 },
    },
  },
  Speed: {
    base: 'm/s',
    units: {
      'm/s': { label: 'm/s', factor: 1 },
      'km/h': { label: 'km/h', factor: 1 / 3.6 },
      mph: { label: 'mph', factor: 0.44704 },
      kn: { label: 'Knot (kn)', factor: 1852 / 3600 },
      'ft/s': { label: 'ft/s', factor: 0.3048 },
    },
  },
  Force: {
    base: 'N',
    units: {
      N: { label: 'Newton (N)', factor: 1 },
      kN: { label: 'Kilonewton (kN)', factor: 1000 },
      lbf: { label: 'Pound-force (lbf)', factor: 4.44822161526 },
      kgf: { label: 'Kilogram-force (kgf)', factor: 9.80665 },
      dyn: { label: 'Dyne (dyn)', factor: 1e-5 },
    },
  },
  Area: {
    base: 'm2',
    units: {
      m2: { label: 'Square meter (m²)', factor: 1 },
      cm2: { label: 'Square cm (cm²)', factor: 1e-4 },
      mm2: { label: 'Square mm (mm²)', factor: 1e-6 },
      km2: { label: 'Square km (km²)', factor: 1e6 },
      ha: { label: 'Hectare (ha)', factor: 1e4 },
      acre: { label: 'Acre', factor: 4046.8564224 },
      ft2: { label: 'Square foot (ft²)', factor: 0.09290304 },
    },
  },
  Volume: {
    base: 'm3',
    units: {
      m3: { label: 'Cubic meter (m³)', factor: 1 },
      L: { label: 'Liter (L)', factor: 0.001 },
      mL: { label: 'Milliliter (mL)', factor: 1e-6 },
      gal: { label: 'US Gallon (gal)', factor: 0.003785411784 },
      ft3: { label: 'Cubic foot (ft³)', factor: 0.028316846592 },
      in3: { label: 'Cubic inch (in³)', factor: 1.6387064e-5 },
    },
  },
};

export function convertUnit(category, value, fromUnit, toUnit) {
  if (!Number.isFinite(value)) throw new Error('Invalid value');
  const cat = UNIT_CATEGORIES[category];
  if (!cat) throw new Error('Unknown category');

  if (category === 'Temperature') {
    let kelvin;
    if (fromUnit === 'C') kelvin = value + 273.15;
    else if (fromUnit === 'F') kelvin = (value - 32) * (5 / 9) + 273.15;
    else if (fromUnit === 'K') kelvin = value;
    else throw new Error('Unknown unit');

    if (toUnit === 'C') return kelvin - 273.15;
    if (toUnit === 'F') return (kelvin - 273.15) * (9 / 5) + 32;
    if (toUnit === 'K') return kelvin;
    throw new Error('Unknown unit');
  }

  const from = cat.units[fromUnit];
  const to = cat.units[toUnit];
  if (!from || !to) throw new Error('Unknown unit');
  return (value * from.factor) / to.factor;
}
