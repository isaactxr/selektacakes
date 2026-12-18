import { test, expect, type Page } from '@playwright/test'

const detail = {
  id: 'pedido-detalhe', numeroPedido: 904, nomeCliente: 'Ana Ribeiro',
  data: '2026-11-07', valor: 145.5, data_entrega: '2026-11-08',
  horarioEntrega: '10:00', endereco: 'Rua das Flores, 15', observacoes: 'Portão azul',
  status: 'pendente', status_pagamento: 'parcial', total_pago: 45.5, saldo: 100,
  pagamentos: [{ id: 'pagamento-detalhe', data: '2026-11-07', forma: 'Pix', valor: 45.5, estornado_em: null }],
}
async function openDetail(page: Page) {
  expect((await page.request.post('/api/auth/login', { data: { usuario: 'e2e-admin', senha: process.env.E2E_PASSWORD || 'test-only-local-password' } })).status()).toBe(200)
  await page.route('**/api/gestao/**', route => {
    const path = new URL(route.request().url()).pathname.replace('/api/gestao', '')
    return route.fulfill({ json: path === '/pedidos/pedido-detalhe' ? detail : [] })
  })
  await page.goto('/admin/pedidos/pedido-detalhe')
  await expect(page.getByRole('heading', { name: 'Pedido #904', exact: true })).toBeVisible()
}

test('estorno requires reason, can cancel and sends the encoded reason only after confirmation', async ({ page }) => {
  await openDetail(page)
  const reversals: URL[] = []
  await page.route('**/api/gestao/pagamentos/**', route => {
    reversals.push(new URL(route.request().url()))
    return route.fulfill({ status: 204 })
  })
  await page.getByRole('button', { name: 'Estornar', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Estornar pagamento', exact: true })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Confirmar estorno', exact: true }).click()
  await expect(dialog.getByLabel('Motivo do estorno', { exact: true })).toHaveAttribute('aria-invalid', 'true')
  expect(reversals).toHaveLength(0)
  await dialog.getByLabel('Motivo do estorno', { exact: true }).fill('Duplicado / Pix & caixa')
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
  expect(reversals).toHaveLength(0)
  await page.getByRole('button', { name: 'Estornar', exact: true }).click()
  await dialog.getByLabel('Motivo do estorno', { exact: true }).fill('Duplicado / Pix & caixa')
  await dialog.getByRole('button', { name: 'Confirmar estorno', exact: true }).click()
  await expect.poll(() => reversals.length).toBe(1)
  expect(reversals[0].pathname).toBe('/api/gestao/pagamentos/pagamento-detalhe')
  expect(reversals[0].searchParams.get('motivo')).toBe('Duplicado / Pix & caixa')
  await expect(dialog).not.toBeVisible()
})

test('localized payment keeps canonical payload and draft after failure with a new UUID on every attempt', async ({ page }) => {
  await openDetail(page)
  const payments: Record<string, unknown>[] = []
  await page.route('**/api/gestao/pedidos/pedido-detalhe/pagamentos?**', route => {
    payments.push(route.request().postDataJSON())
    return route.fulfill({ status: 400, json: { error: 'Pagamento recusado para teste.' } })
  })
  await page.getByLabel('Valor recebido', { exact: true }).fill('12,35')
  await page.getByLabel('Data do pagamento', { exact: true }).fill('08/11/2026')
  await page.getByLabel('Forma', { exact: true }).selectOption('Dinheiro')
  await page.getByRole('button', { name: 'Registrar pagamento', exact: true }).click()
  await expect(page.locator('.sc-order-detail').getByRole('alert')).toContainText('Pagamento recusado para teste.')
  expect(payments).toHaveLength(1)
  expect(payments[0]).toEqual({ valor: '12.35', forma: 'Dinheiro', data: '2026-11-08', chave: expect.any(String) })
  await expect(page.getByLabel('Valor recebido', { exact: true })).toHaveValue('12,35')
  await expect(page.getByLabel('Data do pagamento', { exact: true })).toHaveValue('08/11/2026')
  await page.getByRole('button', { name: 'Registrar pagamento', exact: true }).click()
  await expect.poll(() => payments.length).toBe(2)
  expect(payments[1].chave).not.toBe(payments[0].chave)
  expect(String(payments[0].chave)).toMatch(/^[0-9a-f-]{36}$/)
})

test('localized order edit retains the seven-field PUT contract and failed draft', async ({ page }) => {
  await openDetail(page)
  const edits: Record<string, unknown>[] = []
  await page.route('**/api/gestao/pedidos/pedido-detalhe?**', route => {
    if (route.request().method() !== 'PUT') return route.fallback()
    edits.push(route.request().postDataJSON())
    return route.fulfill({ status: 400, json: { error: 'Alteração recusada para teste.' } })
  })
  await page.getByLabel('Valor', { exact: true }).fill('150,75')
  await page.getByLabel('Data da venda', { exact: true }).fill('06/11/2026')
  await page.getByLabel('Data da entrega', { exact: true }).fill('')
  await page.getByLabel('Horário', { exact: true }).fill('15:30')
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click()
  await expect(page.locator('.sc-order-detail').getByRole('alert')).toContainText('Alteração recusada para teste.')
  expect(edits).toEqual([{ nomeCliente: 'Ana Ribeiro', data: '2026-11-06', valor: '150.75', endereco: 'Rua das Flores, 15', dataEntrega: '', horarioEntrega: '15:30', observacoes: 'Portão azul' }])
  await expect(page.getByLabel('Valor', { exact: true })).toHaveValue('150,75')
})

test('pending reversal blocks closing the dialog and retains the reason when the server rejects it', async ({ page }) => {
  await openDetail(page)
  let release: () => void = () => {}
  const response = new Promise<void>(resolve => { release = resolve })
  let sent = false
  await page.route('**/api/gestao/pagamentos/**', async route => {
    sent = true
    await response
    await route.fulfill({ status: 400, json: { error: 'Estorno recusado para teste.' } })
  })
  await page.getByRole('button', { name: 'Estornar', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Estornar pagamento', exact: true })
  await dialog.getByLabel('Motivo do estorno', { exact: true }).fill('Pagamento duplicado')
  await dialog.getByRole('button', { name: 'Confirmar estorno', exact: true }).click()
  await expect.poll(() => sent).toBe(true)
  await expect(dialog.getByRole('button', { name: 'Cancelar', exact: true })).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeVisible()
  await page.mouse.click(1, 1)
  await expect(dialog).toBeVisible()
  release()
  await expect(dialog.getByRole('alert')).toContainText('Estorno recusado para teste.')
  await expect(dialog.getByLabel('Motivo do estorno', { exact: true })).toHaveValue('Pagamento duplicado')
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(dialog).not.toBeVisible()
})
