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
});
