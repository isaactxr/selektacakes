import { test, expect } from '@playwright/test'

test('login usa os campos acessíveis e a identidade do design system', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Entrar', exact: true })).toHaveClass(/sc-page-title/)
  await expect(page.getByLabel('Usuário', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Senha', { exact: true })).toBeVisible()
})
