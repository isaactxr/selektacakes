import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { emptySummary, fullSummary, stock, users } from './fixtures/etapa2'

async function signIn(page: Page) {
  const response = await page.request.post('/api/auth/login', {
    data: {
      usuario: 'e2e-admin',
      senha: process.env.E2E_PASSWORD || 'test-only-local-password',
    },
  })
  expect(response.status()).toBe(200)
}
async function fixtures(page: Page, filled = true) {
  await page.route('**/api/gestao/dashboard/resumo?**', (route) =>
    route.fulfill({ json: filled ? fullSummary : emptySummary }),
  )
  await page.route('**/api/insumos', (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({ json: filled ? stock : [] })
      : route.fallback(),
  )
  await page.route('**/api/usuarios', (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({ json: filled ? users : [] })
      : route.fallback(),
  )
}

for (const screen of [
  {
    name: 'dashboard',
    url: '/admin/dashboard',
    title: 'Dashboard (Visão Geral)',
    ready: 'Resultados do período',
  },
  {
    name: 'estoque',
    url: '/admin/estoque',
    title: 'Estoque',
    ready: 'Encontre seus insumos',
  },
  {
    name: 'usuarios',
    url: '/admin/usuarios',
    title: 'Usuários',
    ready: 'Encontrar usuários',
  },
]) {
  test(`${screen.name}: screenshots, empty/data, AA and responsive layout`, async ({
    page,
  }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await signIn(page)
    for (const filled of [false, true]) {
      await page.unrouteAll({ behavior: 'wait' })
      await fixtures(page, filled)
      await page.goto(screen.url)
      await expect(
        page.getByRole('heading', { name: screen.title, exact: true }),
      ).toBeVisible()
      await expect(
        page.getByRole('heading', { name: screen.ready, exact: true }),
      ).toBeVisible()
      await expect(
        page.getByRole('status').filter({ hasText: /Carregando/ }),
      ).toHaveCount(0)
      if (screen.name === 'estoque')
        await expect(
          page.getByRole('heading', {
            name: filled
              ? 'Farinha de trigo especial'
              : 'Seu estoque começa aqui',
            exact: true,
          }),
        ).toBeVisible()
      if (screen.name === 'usuarios')
        await expect(
          page.getByText(
            filled ? 'Marina Costa' : 'Vamos organizar os acessos?',
            { exact: true },
          ),
        ).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      for (const width of [1440, 375]) {
        await page.setViewportSize({
          width,
          height: width === 375 ? 812 : 1000,
        })
        await page.evaluate(() => window.scrollTo(0, 0))
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        ).toBe(true)
        const audit = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze()
        expect(
          audit.violations.map((v) => ({
            id: v.id,
            nodes: v.nodes.map((n) => n.target),
          })),
        ).toEqual([])
        const suffix = filled ? 'com-dados' : 'vazio'
        await page.screenshot({
          path: `.superpowers/etapa-2/${screen.name}-${suffix}-${width}.png`,
          fullPage: true,
          animations: 'disabled',
          style: 'nextjs-portal { display:none !important; }',
        })
        await page.screenshot({
          path: `.superpowers/etapa-2/${screen.name}-${suffix}-${width}-preview.png`,
          animations: 'disabled',
          style: 'nextjs-portal { display:none !important; }',
        })
      }
    }
    expect(errors).toEqual([])
  })
}

test('stock form, filters and confirmation keep their existing API contracts', async ({
  page,
}) => {
  await signIn(page)
  await fixtures(page)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/admin/estoque')
  await expect(
    page.getByRole('heading', {
      name: 'Farinha de trigo especial',
      exact: true,
    }),
  ).toBeVisible()
  await page
    .getByRole('checkbox', { name: 'Estoque baixo', exact: true })
    .check()
  await expect(
    page.getByRole('heading', {
      name: 'Chocolate meio amargo 54%',
      exact: true,
    }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', {
      name: 'Farinha de trigo especial',
      exact: true,
    }),
  ).toHaveCount(0)
  await page
    .getByRole('button', { name: 'Limpar filtros', exact: true })
    .click()
  await page.getByRole('button', { name: '+ Novo insumo', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Novo insumo', exact: true })
  await expect(dialog).toBeVisible()
  expect(
    await dialog
      .locator('form')
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true)
  await dialog
    .getByLabel('Nome do insumo *', { exact: true })
    .fill('Farinha visual de teste')
  let body: Record<string, unknown> | undefined
  await page.route('**/api/insumos', (route) => {
    if (route.request().method() === 'POST') {
      body = route.request().postDataJSON()
      return route.fulfill({ json: { id: 'somente-interceptado' } })
    }
    return route.fallback()
  })
  await dialog
    .getByRole('button', { name: 'Cadastrar insumo', exact: true })
    .click()
  await expect(dialog).not.toBeVisible()
  await expect(
    page.getByRole('button', { name: '+ Novo insumo', exact: true }),
  ).toBeFocused()
  await page.getByRole('button', { name: '+ Novo insumo', exact: true }).click()
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(dialog).not.toBeVisible()
  await expect(
    page.getByRole('button', { name: '+ Novo insumo', exact: true }),
  ).toBeFocused()
  expect(body).toMatchObject({
    nome: 'Farinha visual de teste',
    quantidadeAtual: 0,
    estoqueMinimo: 0,
    status: 'ativo',
    categoria: 'Outros',
  })
  const card = page.locator('.sc-card').filter({
    has: page.getByRole('heading', {
      name: 'Farinha de trigo especial',
      exact: true,
    }),
  })
  await card.getByRole('button', { name: 'Inativar', exact: true }).click()
  const confirm = page.getByRole('dialog', {
    name: 'Confirmar ação',
    exact: true,
  })
  await expect(confirm).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(confirm).not.toBeVisible()
})

test('users forms preserve roles, password payloads and current-user safeguards', async ({
  page,
}) => {
  await signIn(page)
  await fixtures(page)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/admin/usuarios')
  const current = page
    .locator('.sc-card')
    .filter({ has: page.getByText('Marina Costa', { exact: true }) })
  await expect(
    current.getByRole('button', { name: 'Excluir', exact: true }),
  ).toBeDisabled()
  await expect(
    current.getByRole('button', { name: 'Desativar', exact: true }),
  ).toBeDisabled()
  await page
    .getByRole('button', { name: '+ Novo usuário', exact: true })
    .click()
  const form = page.locator('form').filter({
    has: page.getByRole('button', { name: 'Cadastrar usuário', exact: true }),
  })
  await form.getByLabel('Nome', { exact: true }).fill('Usuária de demonstração')
  await form.getByLabel('Usuário', { exact: true }).fill('demo.somente-teste')
  await form
    .getByLabel('Senha inicial', { exact: true })
    .fill('example-only-password')
  await form
    .getByLabel('Confirmar senha', { exact: true })
    .fill('example-only-password')
  let body: Record<string, unknown> | undefined
  await page.route('**/api/usuarios', (route) => {
    if (route.request().method() === 'POST') {
      body = route.request().postDataJSON()
      return route.fulfill({ json: { id: 'somente-interceptado' } })
    }
    return route.fallback()
  })
  await form
    .getByRole('button', { name: 'Cadastrar usuário', exact: true })
    .click()
  await expect(form).not.toBeVisible()
  expect(body).toMatchObject({
    nome: 'Usuária de demonstração',
    usuario: 'demo.somente-teste',
    perfil: 'entregador',
    ativo: true,
    senha: 'example-only-password',
    confirmacaoSenha: 'example-only-password',
  })
  const other = page
    .locator('.sc-card')
    .filter({ has: page.getByText('Ana Beatriz', { exact: true }) })
  await other.getByRole('button', { name: 'Editar', exact: true }).click()
  const editForm = page
    .locator('form')
    .filter({
      has: page.getByRole('heading', { name: 'Editar usuário', exact: true }),
    })
  await expect(editForm.getByLabel('Nome', { exact: true })).toHaveValue(
    'Ana Beatriz',
  )
  await editForm
    .getByLabel('Nome', { exact: true })
    .fill('Ana Beatriz · revisada')
  let editBody: unknown
  await page.route('**/api/usuarios/foto-ana', (route) => {
    editBody = route.request().postDataJSON()
    return route.fulfill({ json: { ok: true } })
  })
  await editForm.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(editForm).not.toBeVisible()
  expect(editBody).toEqual({
    nome: 'Ana Beatriz · revisada',
    usuario: 'ana.demo',
    perfil: 'entregador',
  })
  await other.getByRole('button', { name: 'Senha', exact: true }).click()
  await expect(other.getByLabel('Nova senha', { exact: true })).toBeVisible()
  await other
    .getByLabel('Nova senha', { exact: true })
    .fill('another-only-test-password')
  await other
    .getByLabel('Confirmar nova senha', { exact: true })
    .fill('another-only-test-password')
  let passwordBody: unknown
  await page.route('**/api/usuarios/foto-ana/senha', (route) => {
    passwordBody = route.request().postDataJSON()
    return route.fulfill({ json: { ok: true } })
  })
  await other.getByRole('button', { name: 'Redefinir', exact: true }).click()
  await expect(other.getByLabel('Nova senha', { exact: true })).toHaveCount(0)
  expect(passwordBody).toEqual({
    senha: 'another-only-test-password',
    confirmacaoSenha: 'another-only-test-password',
  })
})

test('dashboard period and search retain their requests and displayed totals', async ({
  page,
}) => {
  await signIn(page)
  await fixtures(page)
  await page.goto('/admin/dashboard')
  await page.getByLabel('Período', { exact: true }).selectOption('semestre')
  const changed = page.waitForRequest(
    (request) =>
      request.url().includes('/dashboard/resumo?de=2026-07-01') &&
      request.url().includes('ate=2026-12-31'),
  )
  await page.getByLabel('Ano', { exact: true }).selectOption('2026')
  await page.getByLabel('Semestre', { exact: true }).selectOption('2')
  await changed
  let body: unknown
  await page.route('**/api/gestao/assistente/perguntar?**', (route) => {
    body = route.request().postDataJSON()
    return route.fulfill({
      json: { resposta: 'Consulta de demonstração', resumo: [], detalhes: [] },
    })
  })
  await page
    .getByLabel('O que você gostaria de consultar?', { exact: true })
    .fill('Quanto gastei com chocolate?')
  await page.getByRole('button', { name: 'Buscar', exact: true }).click()
  await expect(
    page.getByText('Consulta de demonstração', { exact: true }),
  ).toBeVisible()
  expect(body).toEqual({
    pergunta: 'Quanto gastei com chocolate?',
    de: '2026-07-01',
    ate: '2026-12-31',
  })
  const heights = await page
    .locator('.sc-chart-card')
    .evaluateAll((elements) =>
      elements.map((el) => el.getBoundingClientRect().height),
    )
  expect(heights).toHaveLength(5)
  expect(new Set(heights).size).toBe(1)
})
