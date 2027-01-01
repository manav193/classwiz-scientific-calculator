import { test, expect } from '@playwright/test';

async function switchMode(page, mode) {
  await page.click('#btn-mode-menu');
  await page.click(`.mode-tile[data-mode="${mode}"]`);
}

test.describe('ClassWiz fx-991EX Pro Scientific Calculator E2E', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('COMP: trigonometry, exact surds/fractions, S<=>D toggle, SHIFT & HYP, and Tape', async ({ page }) => {
    const result = page.getByTestId('lcd-result');

    // sin(45) in DEG -> exact √2/2, then S<=>D -> 0.7071067812
    await page.click('[data-key-id="sin"]');
    await page.click('[data-key-id="n4"]');
    await page.click('[data-key-id="n5"]');
    await page.click('[data-key-id="rparen"]');
    await page.click('[data-key-id="eq"]');
    await expect(result).toHaveText('√2/2');

    await page.click('[data-key-id="sd"]');
    await expect(result).toHaveText('0.7071067812');

    await page.click('[data-key-id="sd"]');
    await expect(result).toHaveText('√2/2');

    // Fraction addition: 1/3 + 1/6 = 1/2 -> S<=>D -> 0.5
    await page.click('[data-key-id="ac"]');
    await page.click('[data-key-id="n1"]');
    await page.click('[data-key-id="div"]');
    await page.click('[data-key-id="n3"]');
    await page.click('[data-key-id="add"]');
    await page.click('[data-key-id="n1"]');
    await page.click('[data-key-id="div"]');
    await page.click('[data-key-id="n6"]');
    await page.click('[data-key-id="eq"]');
    await expect(result).toHaveText('1/2');

    await page.click('[data-key-id="sd"]');
    await expect(result).toHaveText('0.5');

    // SHIFT + sin => sin⁻¹(0.5) = 30 in DEG
    await page.click('[data-key-id="ac"]');
    await page.click('[data-action="SHIFT"]');
    await page.click('[data-key-id="sin"]');
    await page.click('[data-key-id="n0"]');
    await page.click('[data-key-id="dot"]');
    await page.click('[data-key-id="n5"]');
    await page.click('[data-key-id="rparen"]');
    await page.click('[data-key-id="eq"]');
    await expect(result).toHaveText('30');

    // Tape should have recorded calculations
    await expect(page.locator('#tape-count')).toHaveText('3');
  });

  test('CMPLX: Rectangular & Polar conversion (▶r∠θ and ▶a+bi) and conjugate', async ({ page }) => {
    await switchMode(page, 'CMPLX');
    const result = page.getByTestId('lcd-result');
    const input = page.locator('#lcd-expr-input');

    // Evaluate (3+4i)▶r∠θ -> 5∠53.13010235
    await input.fill('(3+4i)▶r∠θ');
    await page.click('[data-key-id="eq"]');
    await expect(result).toHaveText('5∠53.13010235');

    // Toggle back to rectangular via S<=>D or ▶a+bi chip
    await page.click('[data-cmplx-convert="RECT"]');
    await expect(result).toHaveText('3 + 4i');

    // Conjg(3+4i)
    await input.fill('Conjg(3+4i)');
    await page.click('[data-key-id="eq"]');
    await expect(result).toHaveText('3 - 4i');
  });

  test('MATRIX & VECTOR: 3x3 determinant, inverse, and vector dot/cross products', async ({ page }) => {
    await switchMode(page, 'MATRIX');
    const result = page.getByTestId('lcd-result');

    // Default MatA = [[1,2,3],[0,1,4],[5,6,0]] has Det = 1
    await page.click('[data-mat-op="Det(MatA)"]');
    await expect(result).toHaveText('1');

    // Inverse MatA⁻¹ first row [-24  18  5]
    await page.click('[data-mat-op="MatA⁻¹"]');
    await expect(result).toContainText('[-24  18  5]');
    await expect(result).toContainText('[20  -15  -4]');
    await expect(result).toContainText('[-5  4  1]');

    // Switch to Vector Editor tab: VctA=[1,2,3], VctB=[4,-5,6]
    await page.click('[data-mtab="vector"]');
    await page.click('[data-mat-op="VctA·VctB"]');
    // 1*4 + 2*(-5) + 3*6 = 4 - 10 + 18 = 12
    await expect(result).toHaveText('12');

    await page.click('[data-mat-op="VctA×VctB"]');
    // [2*6 - 3*(-5), 3*4 - 1*6, 1*(-5) - 2*4] = [27, 6, -13]
    await expect(result).toHaveText('[27, 6, -13]');
  });

  test('EQUATION: Quadratic (complex roots), Cubic, and 3x3 Linear Solver', async ({ page }) => {
    await switchMode(page, 'EQUATION');
    const out = page.locator('#eq-output');

    // Quadratic x^2 + 0x + 1 = 0 -> x1 = i, x2 = -i
    await page.fill('#eq-qa', '1');
    await page.fill('#eq-qb', '0');
    await page.fill('#eq-qc', '1');
    await page.click('#btn-eq-solve');
    await expect(out).toContainText('x1 = i');
    await expect(out).toContainText('x2 = -i');

    // Cubic x^3 - 6x^2 + 11x - 6 = 0 -> roots 3, 2, 1
    await page.click('[data-etab="cubic"]');
    await page.click('#btn-eq-solve');
    await expect(out).toContainText('x1 = 3');
    await expect(out).toContainText('x2 = 2');
    await expect(out).toContainText('x3 = 1');

    // 3x3 Linear system default: x=2, y=3, z=-1
    await page.click('[data-etab="lin3"]');
    await page.click('#btn-eq-solve');
    await expect(out).toContainText('x = 2');
    await expect(out).toContainText('y = 3');
    await expect(out).toContainText('z = -1');
  });

  test('CALCULUS & TABLE: Definite Integral, Derivative, and Function Table', async ({ page }) => {
    await switchMode(page, 'CALCULUS');
    const result = page.getByTestId('lcd-result');

    // Definite Integral of x^2 from 0 to 3 = 9
    await page.click('#btn-calc-run');
    await expect(result).toHaveText('9');

    // Derivative of x^3 + 2x at x = 2 => 3(4) + 2 = 14
    await page.click('[data-ctab="deriv"]');
    await page.click('#btn-calc-run');
    await expect(result).toHaveText('14');

    // Function table f(x) = x^2 - 1 from -2 to 2 step 1 => 5 rows
    await page.click('[data-ctab="table"]');
    await page.click('#btn-calc-run');
    await expect(page.locator('#calc-table-wrap tbody tr')).toHaveCount(5);
  });

  test('BASE-N, CODATA Constants & Unit Conversions', async ({ page }) => {
    await switchMode(page, 'BASEN');

    // HEX: FF AND 0F = DEC 15, HEX F, BIN 1111, OCT 17
    await page.selectOption('#basen-base', 'HEX');
    await page.fill('#basen-expr', 'FF AND 0F');
    await page.click('#btn-basen-eval');
    await expect(page.getByTestId('basen-dec')).toHaveText('15');
    await expect(page.getByTestId('basen-hex')).toHaveText('F');
    await expect(page.getByTestId('basen-bin')).toHaveText('1111');
    await expect(page.getByTestId('basen-oct')).toHaveText('17');

    // CODATA Constants (44 constants)
    await page.click('[data-btab="constants"]');
    await expect(page.locator('.const-item')).toHaveCount(44);
    await page.fill('#const-search', 'Speed of light');
    await expect(page.locator('.const-item')).toHaveCount(1);

    // Unit Converter: 100 C -> 212 F
    await page.click('[data-btab="units"]');
    await page.selectOption('#unit-cat', 'Temperature');
    await page.fill('#unit-val', '100');
    await page.selectOption('#unit-from', 'C');
    await page.selectOption('#unit-to', 'F');
    await expect(page.locator('#unit-result-val')).toHaveText('212');
  });

  test('Physical laptop keyboard input & Tape result reuse', async ({ page }) => {
    const result = page.getByTestId('lcd-result');
    // Blur input so global keyboard shortcuts ('s' -> 'sin(') are active
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('s');
    await page.keyboard.type('30)');
    await page.keyboard.press('Enter');
    await expect(result).toHaveText('1/2');

    // Reuse from Tape
    await page.keyboard.press('Escape');
    await page.locator('[data-reuse-idx="0"]').click();
    await expect(page.locator('#lcd-expr-input')).toHaveValue('1/2');
  });

  test('Mobile 360x800 viewport: zero horizontal overflow and min 42px touch keys', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/');

    const metrics = await page.evaluate(() => {
      const overflow = document.documentElement.scrollWidth - window.innerWidth;
      const keys = [...document.querySelectorAll('.sci-grid .key, .num-grid .key')];
      const minHeight = Math.min(...keys.map((k) => k.getBoundingClientRect().height));
      return { overflow, minHeight, keyCount: keys.length };
    });

    expect(metrics.keyCount).toBe(44);
    expect(metrics.overflow).toBeLessThanOrEqual(0);
    expect(metrics.minHeight).toBeGreaterThanOrEqual(42);
  });

  test('COMP UX: auto-Ans continuation, fresh entry after =, scientific notation precedence, and DMS', async ({ page }) => {
    const result = page.getByTestId('lcd-result');
    const input = page.locator('#lcd-expr-input');

    // 5 + 3 = 8, then + 2 = 10 (auto-Ans), then 9 * 4 = 36 (fresh entry)
    await page.click('[data-key-id="n5"]');
    await page.click('[data-key-id="add"]');
    await page.click('[data-key-id="n3"]');
    await page.click('[data-key-id="eq"]');
    await expect(result).toHaveText('8');

    await page.click('[data-key-id="add"]');
    await expect(input).toHaveValue('Ans+');
    await page.click('[data-key-id="n2"]');
    await page.click('[data-key-id="eq"]');
    await expect(result).toHaveText('10');

    await page.click('[data-key-id="n9"]');
    await expect(input).toHaveValue('9');
    await page.click('[data-key-id="mul"]');
    await page.click('[data-key-id="n4"]');
    await page.click('[data-key-id="eq"]');
    await expect(result).toHaveText('36');

    // Scientific notation precedence: 6×10^6 ÷ 2×10^3 = 3000
    await input.fill('6×10^6 ÷ 2×10^3');
    await page.click('[data-key-id="eq"]');
    await expect(result).toHaveText('3000');

    // Multi-term DMS entry using DMS_KEY button: 12°30' + 1°15' = 13.75 -> ◀DMS -> 13°45'0"
    await page.click('[data-key-id="ac"]');
    await page.click('[data-key-id="n1"]');
    await page.click('[data-key-id="n2"]');
    await page.click('[data-key-id="dms"]');
    await page.click('[data-key-id="n3"]');
    await page.click('[data-key-id="n0"]');
    await page.click('[data-key-id="dms"]');
    await page.click('[data-key-id="add"]');
    await page.click('[data-key-id="n1"]');
    await page.click('[data-key-id="dms"]');
    await page.click('[data-key-id="n1"]');
    await page.click('[data-key-id="n5"]');
    await page.click('[data-key-id="dms"]');
    await page.click('[data-key-id="eq"]');
    await expect(result).toHaveText('55/4');

    await page.click('[data-action="SHIFT"]');
    await page.click('[data-key-id="dms"]');
    await expect(result).toHaveText(`13°45'0"`);

    // Unknown identifier must show Syntax ERROR (not 0)
    await input.fill('sni(30)');
    await page.click('[data-key-id="eq"]');
    await expect(result).toHaveText('Syntax ERROR');
  });

  test('Variables (STO/RCL, M+, CLEAR_ALL), Angle Mode & Theme Persistence, and Native Dialogs', async ({ page }) => {
    const result = page.getByTestId('lcd-result');
    const input = page.locator('#lcd-expr-input');

    // Compute 42 -> STO into A via Variable Memory native <dialog>
    await input.fill('6*7');
    await page.click('[data-key-id="eq"]');
    await expect(result).toHaveText('42');

    await page.click('#btn-vars');
    await expect(page.locator('#var-modal')).toHaveAttribute('open', '');
    await page.click('[data-var-sto="A"]');
    // Close via Escape (native <dialog> behavior)
    await page.keyboard.press('Escape');
    await expect(page.locator('#var-modal')).not.toHaveAttribute('open', '');

    // Toggle theme to light & angle mode to RAD, then reload and verify persistence
    await page.click('#btn-theme');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.click('#btn-angle-cycle');
    await expect(page.locator('#btn-angle-cycle')).toHaveText('RAD');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('#btn-angle-cycle')).toHaveText('RAD');

    // Recall persisted variable A and evaluate sin(π/6) in RAD
    await input.fill('A + sin(π/6)');
    await page.click('[data-key-id="eq"]');
    await expect(result).toHaveText('85/2');

    // SHIFT + 9 (CLEAR_ALL) must reset both LCD display and memory
    await page.click('[data-action="SHIFT"]');
    await page.click('[data-key-id="n9"]');
    await expect(result).toHaveText('0');
    await input.fill('A');
    await page.click('[data-key-id="eq"]');
    await expect(result).toHaveText('0');
  });

  test('Calculus symbolic bounds (∫ sin(x) 0..π), Unit suffix update, and Tape expression reload', async ({ page }) => {
    const result = page.getByTestId('lcd-result');

    // Switch angle mode to RAD, compute ∫(sin(x), 0..π) = 2 via Enter key
    await page.click('#btn-angle-cycle');
    await switchMode(page, 'CALCULUS');
    await page.fill('#calc-int-fx', 'sin(x)');
    await page.fill('#calc-int-a', '0');
    await page.fill('#calc-int-b', 'π');
    await page.locator('#calc-int-b').press('Enter');
    await expect(result).toHaveText('2');

    // Unit converter: changing To unit updates both value and unit suffix label
    await switchMode(page, 'BASEN');
    await page.click('[data-btab="units"]');
    await page.selectOption('#unit-cat', 'Temperature');
    await page.fill('#unit-val', '0');
    await page.selectOption('#unit-from', 'C');
    await page.selectOption('#unit-to', 'K');
    await expect(page.locator('#unit-result-val')).toHaveText('273.15');
    await expect(page.locator('#unit-result-unit')).toHaveText('K');

    // Equation mode: degenerate cubic displays No solution message
    await switchMode(page, 'EQUATION');
    await page.click('[data-etab="cubic"]');
    await page.fill('#eq-ca', '0');
    await page.fill('#eq-cb', '0');
    await page.fill('#eq-cc', '0');
    await page.fill('#eq-cd', '5');
    await page.locator('#eq-cd').press('Enter');
    await expect(page.locator('#eq-output')).toContainText('No solution');

    // Tape expression reload back into COMP
    await switchMode(page, 'COMP');
    await page.locator('#lcd-expr-input').fill('2+3');
    await page.click('[data-key-id="eq"]');
    await page.click('[data-key-id="ac"]');
    await page.locator('[data-reuse-expr-idx="0"]').click();
    await expect(page.locator('#lcd-expr-input')).toHaveValue('2+3');
  });

  test('SUMMATION (Σ): SHIFT+logn shortcut, series evaluation, S<=>D exact fraction, and Tape', async ({ page }) => {
    const result = page.getByTestId('lcd-result');

    // SHIFT + logn (Σ) opens CALCULUS mode directly on the Σ f(x) tab
    await page.click('[data-action="SHIFT"]');
    await page.click('[data-key-id="logbase"]');
    await expect(page.locator('[data-ctab="sum"]')).toHaveClass(/active/);

    // Default sum Σ(x, 1..10) = 55
    await page.click('#btn-calc-run');
    await expect(result).toHaveText('55');

    // Harmonic sum Σ(1/x, 1..4) = 2.083333333 -> S<=>D -> 25/12
    await page.fill('#calc-sum-fx', '1/x');
    await page.fill('#calc-sum-a', '1');
    await page.fill('#calc-sum-b', '2*2');
    await page.locator('#calc-sum-b').press('Enter');
    await expect(result).toHaveText('2.083333333');

    await page.click('#btn-sd-badge');
    await expect(result).toHaveText('25/12');

    // Verify Tape recorded both summations
    await expect(page.locator('#tape-count')).toHaveText('2');
    await expect(page.locator('.tape-expr').first()).toHaveText('Σ(1/x, 1..2*2)');
  });
});
