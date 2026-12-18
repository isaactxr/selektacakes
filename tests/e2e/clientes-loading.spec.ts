import { test, expect, type Page } from '@playwright/test'
import { crm } from './fixtures/grupo4'

async function login(page: Page, usuario = 'e2e-admin') {
  const response = await page.request.post('/api/auth/login', {
    data: { usuario, senha: process.env.E2E_PASSWORD || 'test-only-local-password' },
  })
  expect(response.status()).toBe(200)
}

for (const width of [375, 1440]) {
  test(`new customer survives initial CRM loading at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 375 ? 812 : 1000 })
    await login(page)
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })

    let releaseInitial!: () => void
    const initialPending = new Promise<void>(resolve => { releaseInitial = resolve })
    let crmRequests = 0
    let initialReleased = false
    const sent: Record<string, unknown>[] = []
    const draft = { nome: 'Contato durante carregamento', telefone: '(85) 98888-1212', cpf: '00000000000' }
    await page.route('**/api/gestao/**', async route => {
      const request = route.request()
      const endpoint = new URL(request.url()).pathname.replace('/api/gestao', '')
      if (request.method() === 'GET' && endpoint === '/crm') {
        crmRequests++
        if (!initialReleased) {
          await initialPending
        }
        const clientes = sent.length ? [...crm.clientes, { ...draft, id: 'cliente-durante-carga', total_pedidos: 0 }] : crm.clientes
        return route.fulfill({ json: { ...crm, clientes } })
      }
      if (request.method() === 'POST' && endpoint === '/clientes') {
        sent.push(request.postDataJSON())
        return route.fulfill({ json: { id: 'cliente-durante-carga' } })
      }
      if (request.method() === 'GET') return route.fulfill({ json: [] })
      return route.fulfill({ status: 409, json: { error: 'Mutação não preparada no teste' } })
    })

    try {
      await page.goto('/admin/clientes')
      // The request has started, but the server response is deliberately unavailable.
      // Waiting for the table here would miss the interaction under investigation.
      await expect.poll(() => crmRequests).toBeGreaterThan(0)
      expect(initialReleased).toBe(false)
      await expect(page.getByLabel('Carregando clientes', { exact: true })).toBeVisible()
      const opener = page.locator('.sc-page-header').getByRole('button', { name: 'Novo cliente', exact: true })
      await opener.click()
      const dialog = page.getByRole('dialog', { name: 'Novo cliente', exact: true })
      await expect(dialog).toBeVisible()
      await dialog.getByLabel('Nome', { exact: true }).fill(draft.nome)
      await dialog.getByLabel('Telefone', { exact: true }).fill(draft.telefone)
      const cpf = dialog.getByLabel('CPF', { exact: true })
      await cpf.fill(draft.cpf)
      await expect(cpf).toBeFocused()
      expect(initialReleased).toBe(false)
      expect(sent).toEqual([])

      const initialResponse = page.waitForResponse(response => response.request().method() === 'GET' && new URL(response.url()).pathname === '/api/gestao/crm')
      const initialRequests = crmRequests
      initialReleased = true
      releaseInitial()
      await initialResponse
      await expect(page.getByLabel('Carregando clientes', { exact: true })).toHaveCount(0)
      await expect(page.locator('.sc-customer-list')).toContainText('Ana Ribeiro')
      await expect(dialog).toBeVisible()
      await expect(dialog.getByLabel('Nome', { exact: true })).toHaveValue(draft.nome)
      await expect(dialog.getByLabel('Telefone', { exact: true })).toHaveValue(draft.telefone)
      await expect(cpf).toHaveValue(draft.cpf)
      await expect(cpf).toBeFocused()
      await expect(dialog.getByRole('alert')).toHaveCount(0)

      await dialog.getByRole('button', { name: 'Cadastrar cliente', exact: true }).click()
      await expect(dialog).not.toBeVisible()
      await expect(page.getByRole('status').filter({ hasText: 'Cliente cadastrado.' })).toBeVisible()
      await expect(page.locator('.sc-customer-list')).toContainText(draft.nome)
      expect(sent).toEqual([draft])
      expect(crmRequests).toBeGreaterThan(initialRequests)
      expect(errors).toEqual([])
    } finally {
      releaseInitial()
    }
  })
}

