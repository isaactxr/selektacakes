import { test, expect } from '@playwright/test'
const password = process.env.E2E_PASSWORD || 'test-only-local-password'
async function login(request: any, user = 'e2e-admin') {
  const r = await request.post('/api/auth/login', {
    data: { usuario: user, senha: password },
  })
  expect(r.status()).toBe(200)
}
test('admin follows order, payment and delivery; company isolation is enforced', async ({
  page,
  request,
}) => {
  await login(request)
  await page.context().addCookies((await request.storageState()).cookies)
  await page.goto('/admin')
  await expect(
    page.getByRole('heading', { name: 'Pedidos e vendas', exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: '+ Novo pedido' }).click()
  const name = `Cliente ${Date.now()}`
  await page.getByLabel('Cliente', { exact: true }).fill(name)
  await page.getByLabel('Valor cobrado', { exact: true }).fill('100')
  await page.getByLabel('Endereço', { exact: true }).fill('Rua Teste, 1')
  await page.getByLabel('Data da entrega', { exact: true }).fill('2026-11-08')
  await page.getByLabel('Horário', { exact: true }).fill('10:00')
  await page.getByRole('button', { name: 'Salvar pedido', exact: true }).click()
  const row = page.getByRole('row').filter({ hasText: name })
  await expect(row).toBeVisible()
  await row.getByRole('link', { name: 'Abrir →' }).click()
  await expect(
    page.getByRole('heading', { name: 'Pagamento', exact: true }),
  ).toBeVisible()
  await page.getByLabel('Valor recebido', { exact: true }).fill('100')
  await page.getByRole('button', { name: 'Registrar pagamento' }).click()
  await expect(page.getByText('Situação: Pago')).toBeVisible()
  const id = page.url().split('/').at(-1)!
  const denied = await request.get(`/api/gestao/pedidos/${id}?empresa_id=2`)
  expect(denied.status()).toBe(403)
  const route = await request.post('/api/gestao/rota?empresa_id=1', {
    data: { pedidoIds: [id], motivo: 'Ensaio automatizado' },
  })
  expect(route.status()).toBe(200)
  const r = await route.json()
  expect(
    (
      await request.patch(`/api/gestao/rota/${r.id}/iniciar?empresa_id=1`, {
        data: {},
      })
    ).status(),
  ).toBe(200)
  expect(
    (
      await request.patch(
        `/api/gestao/rota/${r.id}/concluir-parada?empresa_id=1`,
        { data: { indiceAtual: 0 } },
      )
    ).status(),
  ).toBe(200)
  const final = await (
    await request.get(`/api/gestao/pedidos/${id}?empresa_id=1`)
  ).json()
  expect(final.status).toBe('entregue')
  expect(final.status_pagamento).toBe('pago')
})
test('all administrative modules load on desktop and mobile without runtime errors', async ({
  page,
  request,
}) => {
  await login(request)
  await page.context().addCookies((await request.storageState()).cookies)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  for (const url of [
    '/admin/dashboard',
    '/admin',
    '/admin/clientes',
    '/admin/produtos',
    '/admin/custos',
    '/admin/conciliacao',
    '/admin/funcionarios',
    '/admin/folha',
    '/admin/vales',
    '/admin/diarias',
    '/admin/envelopes',
    '/admin/estoque',
    '/admin/compras',
    '/admin/rotas',
    '/admin/fechamentos',
    '/admin/historico',
    '/admin/usuarios',
    '/admin/empresas',
  ]) {
    await page.goto(url)
    await page.waitForTimeout(400)
    await expect(page.getByRole('heading').first()).toBeVisible()
  }
  expect(errors).toEqual([])
  await page.goto('/admin/dashboard')
  await expect(
    page.getByRole('heading', { name: 'Dashboard (Visão Geral)' }),
  ).toBeVisible()
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({
    path: '.superpowers/unificacao-desktop.png',
    fullPage: true,
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({
    path: '.superpowers/unificacao-mobile.png',
    fullPage: true,
  })
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await expect(
    page.getByRole('navigation', { name: 'Navegação principal' }),
  ).toBeVisible()
})
test('driver cannot read finance or manage users and cross-site writes are rejected', async ({
  request,
}) => {
  await login(request, 'e2e-driver')
  expect((await request.get('/api/gestao/custos?empresa_id=1')).status()).toBe(
    403,
  )
  expect((await request.get('/api/usuarios')).status()).toBe(403)
  expect(
    (
      await request.post('/api/gestao/pedidos?empresa_id=1', {
        headers: { Origin: 'https://untrusted.example' },
        data: {},
      })
    ).status(),
  ).toBe(403)
})

test('imports preview CSV and text without writing payments, then rejects duplicate confirmation', async ({
  request,
}) => {
  await login(request)
  const r = await request.post(
    '/api/gestao/conciliacao/parse-extratos?empresa_id=1',
    {
      multipart: {
        extratos: {
          name: 'mercado-pago.csv',
          mimeType: 'text/csv',
          buffer: Buffer.from(
            'data;descricao;valor;tipo\n07/11/2026;Liberação de dinheiro;123,45;credito',
          ),
        },
      },
    },
  )
  expect(r.status()).toBe(200)
  const result = await r.json()
  expect(result.arquivos).toHaveLength(1)
  const nome = 'Importacao' + Date.now()
  await request.post('/api/gestao/funcionarios?empresa_id=1', {
    data: { nome, salario_base: 2200 },
  })
  const preview = await request.post(
    '/api/gestao/folha/parse-banco-horas?empresa_id=1',
    { data: { texto: nome + ' 10:00' } },
  )
  expect(preview.status()).toBe(200)
  const parsed = await preview.json()
  expect(parsed.previaId).toBeTruthy()
  const payload = {
    previaId: parsed.previaId,
    itens: parsed.itens,
    competencia: '2026-11',
  }
  expect(
    (
      await request.post('/api/gestao/folha/aplicar-banco-horas?empresa_id=1', {
        data: payload,
      })
    ).status(),
  ).toBe(200)
  expect(
    (
      await request.post('/api/gestao/folha/aplicar-banco-horas?empresa_id=1', {
        data: payload,
      })
    ).status(),
  ).toBe(409)
})

test('switching authorized companies clears previous results and foreign IDs stay inaccessible', async ({
  page,
  request,
}) => {
  await login(request, 'e2e-multi')
  await page.context().addCookies((await request.storageState()).cookies)
  const nome = 'EmpresaUm' + Date.now()
  const response = await request.post('/api/gestao/pedidos?empresa_id=1', {
    data: { nomeCliente: nome, data: '2026-11-07', valor: 100 },
  })
  expect(response.status()).toBe(201)
  const p = await response.json()
  await page.goto('/admin')
  await expect(page.getByRole('row').filter({ hasText: nome })).toBeVisible()
  await page
    .getByRole('combobox', { name: 'Empresa', exact: true })
    .selectOption('2')
  await expect(page.getByRole('row').filter({ hasText: nome })).toHaveCount(0)
  await page.goto('/admin/clientes')
  await expect(
    page.getByRole('combobox', { name: 'Empresa', exact: true }),
  ).toHaveValue('2')
  expect(
    (await request.get(`/api/gestao/pedidos/${p.id}?empresa_id=2`)).status(),
  ).toBe(404)
})

test('payroll commands reject read-only GET requests without writing withdrawals', async ({
  request,
}) => {
  await login(request)
  const f = await (
    await request.post('/api/gestao/funcionarios?empresa_id=1', {
      data: { nome: 'GET Guard ' + Date.now() },
    })
  ).json()
  await request.post('/api/gestao/folha?empresa_id=1', {
    data: {
      funcionario_id: f.id,
      competencia: '2028-01',
      salario_liquido: 100,
    },
  })
  const r = await request.get(
    '/api/gestao/folha/marcar-todas-pagas?empresa_id=1',
    { headers: { 'sec-fetch-site': 'cross-site' } },
  )
  expect(r.status()).toBe(405)
})
test('weekly drafts stay visible and become commercial orders when completed', async ({
  request,
}) => {
  await login(request)
  expect(
    (
      await request.post('/api/gestao/vendas/semana?empresa_id=1', {
        data: { mes: '2028-02', semana: 1, quantidadePedidos: 2 },
      })
    ).status(),
  ).toBe(200)
  const drafts = await (
    await request.get(
      '/api/gestao/vendas?empresa_id=1&de=2028-02-01&ate=2028-02-29',
    )
  ).json()
  expect(drafts.length).toBeGreaterThanOrEqual(2)
  const draft = drafts.find((x: any) => x.status === 'rascunho')
  expect(draft).toBeTruthy()
  expect(
    (
      await request.put(`/api/gestao/vendas/${draft.id}?empresa_id=1`, {
        data: { cliente: 'Cliente preenchido', valor: 100 },
      })
    ).status(),
  ).toBe(200)
  const order = await (
    await request.get(`/api/gestao/pedidos/${draft.id}?empresa_id=1`)
  ).json()
  expect(order.status).toBe('pendente')
})
test('contractor daily expenses appear only in their requested month and type', async ({
  request,
}) => {
  await login(request)
  const nome = 'Diarista ' + Date.now()
  await request.post('/api/gestao/custos?empresa_id=1', {
    data: {
      data: '2028-03-05',
      categoria: 'Diarista',
      fornecedor: nome,
      valor: 150,
    },
  })
  const r = await (
    await request.get(
      '/api/gestao/diarias?empresa_id=1&tipo=diaristas&mes=2028-03',
    )
  ).json()
  expect(
    r.some((x: any) => x.nome === nome && x.tipo === 'diarista'),
  ).toBeTruthy()
  const other = await (
    await request.get(
      '/api/gestao/diarias?empresa_id=1&tipo=funcionarios&mes=2028-03',
    )
  ).json()
  expect(other.some((x: any) => x.nome === nome)).toBeFalsy()
})
test('company-limited admin cannot list or reset broader-access administrators', async ({
  request,
}) => {
  await login(request)
  const users = await (await request.get('/api/usuarios')).json()
  expect(users.some((x: any) => x.id === 'e2e-multi')).toBeFalsy()
  expect(
    (
      await request.post('/api/gestao/acessos?empresa_id=1', {
        data: { usuarioId: 'e2e-multi', permitido: false },
      })
    ).status(),
  ).toBe(404)
  expect(
    (
      await request.patch('/api/usuarios/e2e-multi/senha', {
        data: { senha: password },
      })
    ).status(),
  ).toBe(404)
})

test('landing stays public and first-access page and API are removed', async ({
  page,
  request,
}) => {
  await page.goto('/')
  await expect(page.locator('iframe[title="Selekta Cakes"]')).toBeVisible()
  expect((await request.get('/primeiro-acesso')).status()).toBe(404)
  expect(
    (await request.post('/api/primeiro-acesso', { data: {} })).status(),
  ).toBe(404)
})
