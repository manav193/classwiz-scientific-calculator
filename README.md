# ClassWiz fx-991EX Pro Scientific Calculator

A Casio ClassWiz fx-991EX-inspired scientific calculator built as an offline-capable Progressive Web App (PWA) using vanilla JavaScript ES modules, HTML, and CSS.

## Features

- **COMP (Standard & Exact Arithmetic)**
  - Symbolic exact arithmetic with fractions, surds (`√`), and `π` multiples, plus one-tap **S⇔D** (Symbolic ⇔ Decimal) toggling.
  - Trigonometry, inverse trigonometry, hyperbolic functions, logarithms (`ln`, `log10`, `log_b`), roots, factorials, `nPr`/`nCr`, `Pol`/`Rec`, `|x|` absolute value, `Ran#`/`RanInt#`, and scientific notation (`×10^`) with proper precedence.
  - Degree-Minute-Second (**DMS**, `° ′ ″`) input and formatted output with carry handling.
  - Auto-`Ans` continuation when pressing an operator immediately after `=`, and fresh entry when typing a digit.
- **CMPLX (Complex Numbers)**
  - Rectangular (`a+bi`) and polar (`r∠θ`) arithmetic, conjugates (`Conjg`), `arg`, `ReP`, `ImP`, and `▶r∠θ` / `▶a+bi` conversions.
- **MATRIX & VECTOR**
  - Up to 3×3 matrices (`MatA`, `MatB`, `MatC`) with determinant, inverse, transpose, and matrix expressions.
  - 2D/3D vectors (`VctA`, `VctB`, `VctC`) with dot product, cross product, magnitude, and angle between vectors.
- **EQUATION (Polynomial & Linear Systems)**
  - Quadratic (`ax² + bx + c = 0`) with numerically stable roots (including complex roots).
  - Cubic (`ax³ + bx² + cx + d = 0`) with Cardano/trigonometric solver.
  - Simultaneous linear systems (2×2 and 3×3) via RREF with rank-deficient/inconsistency detection.
- **CALCULUS & TABLE**
  - Definite integration (`∫ dx`) using adaptive Gauss–Kronrod quadrature with symbolic bound support (e.g., `0` to `π`).
  - Numerical differentiation (`d/dx`) using a 5-point stencil with central-difference fallback near domain boundaries.
  - Discrete series summation (`Σ f(x)`, `SHIFT` + `logₙ`) with compensated summation, expression bounds, and exact `S⇔D` fraction recognition.
  - Dual-function table generator `f(x)` & `g(x)` with singularity detection.
- **BASE-N, CODATA Constants & Unit Conversions**
  - `DEC`, `HEX`, `BIN`, and `OCT` arithmetic and bitwise operations (`AND`, `OR`, `XOR`, `XNOR`, `NOT`).
  - 44 built-in CODATA physical constants and unit conversions (length, mass, temperature, energy, pressure, angle, speed, data).
- **Variables, Tape History & UX**
  - Memory variables (`A`–`F`, `X`, `Y`, `M`, `Ans`) with `STO`/`RCL`, `M+`/`M-`, and `CLEAR ALL` (`SHIFT` + `9`), persisted in `localStorage`.
  - Calculation tape with click-to-reload expression or result, plus export and clear actions.
  - Dark & light themes, `DEG`/`RAD`/`GRAD` persistence, accessible native `<dialog>` modals, keyboard shortcuts (`s`/`c`/`t`/`p`/`r`/`l`/`g`/`i`), and responsive mobile layout.
  - Offline-ready PWA with Service Worker caching.

## Usage

### Prerequisites
- Node.js 18+ (tested on Node.js 22)

### Install & Run Locally
```bash
npm ci
npm run serve
```
Then open `http://127.0.0.1:4173` in your browser.

### Run Tests
```bash
# Run unit tests (Node.js built-in test runner)
npm run test:unit

# Run end-to-end tests (Playwright)
npm run test:e2e

# Run all tests (unit + E2E)
npm test
```

## Tech Stack

- **Frontend:** Vanilla JavaScript (ES Modules), HTML5, CSS3 (Custom Properties, Grid/Flexbox, native `<dialog>`)
- **Offline / PWA:** Web App Manifest (`manifest.json`) & Service Worker (`service-worker.js`)
- **Local Server:** Node.js `http` static server (`server.js`)
- **Testing:** Node.js `node:test` (`tests/unit/engine.test.js`) & Playwright (`tests/calculator.spec.js`)

## Project Structure

```text
├── index.html              # Calculator layout, keypad, LCD, and native <dialog> modals
├── styles/main.css         # Dark/light themes, responsive keypad, focus & dialog styles
├── server.js               # Static HTTP server with path-traversal protection
├── service-worker.js       # Offline PWA cache
├── manifest.json           # PWA manifest
├── src/
│   ├── app.js              # Main controller, state, keyboard/mouse input, persistence
│   ├── engine/
│   │   ├── parser.js       # Tokenizer, recursive-descent parser, COMP & CMPLX evaluator
│   │   ├── exact.js        # Symbolic rationals, surds, pi multiples, DMS & exact trig
│   │   ├── complex.js      # Complex number operations
│   │   ├── matrix.js       # Matrix & Vector operations
│   │   ├── solver.js       # Quadratic, cubic, and RREF linear system solvers
│   │   ├── calculus.js     # Adaptive Gauss-Kronrod integration, differentiation, tables
│   │   └── basen.js        # Base-N arithmetic, CODATA constants, unit conversions
│   └── ui/
│       ├── keypad.js       # Keypad definitions & SHIFT/ALPHA/HYP labels
│       └── modes.js        # Mode panels (Matrix, Equation, Calculus, Table, Base-N, Units)
└── tests/
    ├── unit/engine.test.js # 22 unit tests across all engine modules
    └── calculator.spec.js  # 11 Playwright E2E tests (desktop + 360px mobile)
```
