import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function signIn(
  page: import('@playwright/test').Page,
  user = 'e2e-admin',
) {
  const response = await page.request.post('/api/auth/login', {
    data: {
      usuario: user,
      senha: process.env.E2E_PASSWORD || 'test-only-local-password',
    },
  })
  expect(response.status()).toBe(200)
}
test('design system requires login and an admin role', async ({ page }) => {
  await page.goto('/design-system')
  await expect(page).toHaveURL(/\/login$/)
  await signIn(page, 'e2e-driver')
  await page.goto('/design-system')
  await expect(page).not.toHaveURL(/\/design-system$/)
  await expect(
    page.getByRole('heading', { name: 'Um toque de cuidado em cada detalhe' }),
  ).toHaveCount(0)
})

test('drawer keeps readable hover and releases the page when resized to desktop', async ({
  page,
}) => {
  await signIn(page)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/design-system')
  const menu = page.getByRole('button', { name: 'Menu', exact: true })
  await menu.hover()
  await expect.soft(menu).toHaveCSS('background-color', 'rgb(118, 47, 72)')
  await menu.click()
  const drawer = page.getByRole('dialog', { name: 'Navegação', exact: true })
  const close = drawer.getByRole('button', { name: 'Fechar diálogo' })
  await close.hover()
  await expect.soft(close).toHaveCSS('background-color', 'rgb(118, 47, 72)')
  const accessibility = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect.soft(accessibility.violations).toEqual([])
  await page.setViewportSize({ width: 1440, height: 1000 })
  await expect(page.locator('.sc-dialog--drawer')).not.toHaveAttribute(
    'open',
    '',
  )
  const action = page.getByRole('button', { name: 'Explorar componentes' })
  await action.focus()
  await expect(action).toBeFocused()
})

test('components support keyboard, files, feedback and responsive navigation', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await signIn(page)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/design-system')
  await expect(
    page.getByRole('heading', { name: 'Um toque de cuidado em cada detalhe' }),
  ).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(page.getByLabel('Preço de venda')).toHaveAttribute(
    'aria-invalid',
    'true',
  )
  await expect(page.getByLabel('Campo desabilitado')).toBeDisabled()
  await expect(
    page.getByRole('button', { name: 'Carregando produtos' }),
  ).toBeDisabled()
  const toggle = page.getByRole('switch', { name: 'Notificações de estoque' })
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await page.getByLabel('Anexo do pedido', { exact: true }).setInputFiles({
    name: 'exemplo.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('demonstração'),
  })
  await expect(page.getByText('exemplo.txt', { exact: true })).toBeVisible()
  await expect(
    page.getByRole('status').filter({ hasText: '1 arquivo selecionado' }),
  ).toBeVisible()
  const opener = page.getByRole('button', { name: 'Abrir diálogo' })
  await opener.click()
  const dialog = page.getByRole('dialog', {
    name: 'Tudo pronto para continuar?',
  })
  await expect(dialog).toBeVisible()
  await expect(
    dialog.getByRole('button', { name: 'Fechar diálogo' }),
  ).toBeFocused()
  await page.screenshot({
    path: '.superpowers/design-system-1440-dialogo.png',
    animations: 'disabled',
  })
  await page.keyboard.press('Shift+Tab')
  await expect(
    dialog.getByRole('button', { name: 'Fechar', exact: true }),
  ).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(
    dialog.getByRole('button', { name: 'Fechar diálogo' }),
  ).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(opener).toBeFocused()
  await page
    .getByRole('button', { name: 'Feedback de erro', exact: true })
    .click()
  await expect(
    page.getByRole('alert').filter({ hasText: 'Não foi possível concluir' }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Feedback de sucesso', exact: true })
    .click()
  // Reproduz CSS legado presente após transição SPA, independentemente da ordem de carga.
  const fs = await import('node:fs/promises')
  const legacyStyles = await fs.readFile('src/features/gestao/styles.css', 'utf8')
  const printScope = await fs.readFile('src/features/gestao/print-scope.css', 'utf8')
  await page.addStyleTag({
    content: legacyStyles.replace("@import './print-scope.css';", printScope),
  })
  await expect(
    page.getByRole('button', { name: 'Explorar componentes' }),
  ).toHaveCSS('background-color', 'rgb(142, 59, 88)')
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: width === 375 ? 812 : 1000 })
    await page.evaluate(() => {
      window.scrollTo(0, 0)
      if (document.activeElement instanceof HTMLElement)
        document.activeElement.blur()
    })
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true)
    const accessibility = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    expect(accessibility.violations).toEqual([])
    await page.screenshot({
      path: `.superpowers/design-system-${width}.png`,
      fullPage: true,
      animations: 'disabled',
    })
    await page.screenshot({
      path: `.superpowers/design-system-${width}-preview.png`,
      animations: 'disabled',
    })
  }
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  const drawer = page.getByRole('dialog', { name: 'Navegação', exact: true })
  await expect(drawer).toBeVisible()
  await expect(
    drawer.getByRole('link', { name: 'Design system', exact: true }),
  ).toHaveAttribute('aria-current', 'page')
  await page.screenshot({
    path: '.superpowers/design-system-375-gaveta.png',
    animations: 'disabled',
  })
  await page.keyboard.press('Escape')
  await expect(drawer).not.toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Menu', exact: true }),
  ).toBeFocused()
  expect(errors).toEqual([])
})
