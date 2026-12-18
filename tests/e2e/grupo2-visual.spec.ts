import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { emptySummary, fullSummary, stock, users } from './fixtures/etapa2'
import {
  month,
  employees,
  envelopes,
  costs,
  ingredients,
  taxes,
  statements,
} from './fixtures/grupo2'
import { mkdir, writeFile, stat } from 'node:fs/promises'

async function login(page: Page) {
  expect(
    (
      await page.request.post('/api/auth/login', {
        data: {
          usuario: 'e2e-admin',
          senha: process.env.E2E_PASSWORD || 'test-only-local-password',
        },
      })
    ).status(),
  ).toBe(200)
}
async function fixtures(page: Page, filled: boolean) {
  await page.route('**/api/gestao/**', (route) => {
    const endpoint = new URL(route.request().url()).pathname.replace(
      '/api/gestao',
      '',
    )
    if (endpoint === '/conciliacao/parse-extratos')
      return route.fulfill({ json: { arquivos: statements } })
    if (route.request().method() !== 'GET') return route.fallback()
    const data: Record<string, unknown> = {
      '/dashboard/resumo': filled ? fullSummary : emptySummary,
      '/funcionarios': filled ? employees : [],
      '/caixa': filled ? envelopes : [],
      '/vendas': filled
        ? [{ id: 'foto-venda', data: `${month}-03`, semana: 1, valor: 4200 }]
        : [],
      '/custos': filled ? costs : [],
      '/envelope': { resumo: [], retiradas: [] },
      '/folha': filled
        ? [
            {
              id: 'foto-folha',
              funcionario_id: 'foto-dani',
              competencia: month,
              valor: 2900,
            },
          ]
        : [],
      '/custos/fechamento': null,
      '/custos/sugestoes': { categorias: [], descricoes: [] },
      '/custos/insumos': filled ? ingredients : [],
      '/custos/impostos': filled ? taxes : [],
    }
    return endpoint in data
      ? route.fulfill({ json: data[endpoint] })
      : route.fallback()
  })
  await page.route('**/api/insumos', (route) =>
    route.fulfill({ json: filled ? stock : [] }),
  )
  await page.route('**/api/usuarios', (route) =>
    route.fulfill({ json: filled ? users : [] }),
  )
}
const screens = [
  {
    name: 'dashboard',
    url: '/admin/dashboard',
    title: 'Dashboard (Visão Geral)',
    ready: 'Resultados do período',
  },
  {
    name: 'envelopes',
    url: '/admin/envelopes',
    title: 'Envelopes',
    ready: 'Registrar retirada relacionada à folha',
  },
  {
    name: 'conciliacao',
    url: '/admin/conciliacao',
    title: 'Conciliação bancária',
    ready: 'Resumo por empresa',
  },
  {
    name: 'custos',
    url: '/admin/custos',
    title: 'Custos',
    ready: 'Gráficos & Análise de Custos',
  },
]
for (const screen of screens) {
  test(`${screen.name}: complete screenshots and visible mobile values`, async ({
    page,
  }) => {
    await login(page)
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    for (const filled of [false, true]) {
      await page.unrouteAll({ behavior: 'wait' })
      await fixtures(page, filled)
      await page.goto(screen.url)
      await expect(
        page.getByRole('heading', { name: screen.title, exact: true }),
      ).toBeVisible()
      await expect(
        page.getByRole('heading', { name: screen.name === 'custos' && !filled ? 'Nenhum custo neste mês' : screen.name === 'conciliacao' ? 'Importar extratos' : screen.ready, exact: true }),
      ).toBeVisible()
      if (screen.name === 'envelopes') {
        if (filled)
          await expect(
            page
              .locator('.sc-envelope-person dt')
              .filter({ hasText: 'Daniela Costa' }),
          ).toBeVisible()
        else
          await expect(
            page.getByRole('heading', {
              name: 'Vamos organizar os envelopes deste mês?',
              exact: true,
            }),
          ).toBeVisible()
      }
      if (screen.name === 'custos' && filled) {
        await page
          .getByRole('button', { name: 'Expandir Todas', exact: true })
          .click()
        await expect(page.getByRole('table').first()).toBeVisible()
      }
      if (screen.name === 'conciliacao' && filled) {
        await page.getByLabel('Extratos', { exact: true }).setInputFiles({
          name: 'conferencia-demo.csv',
          mimeType: 'text/csv',
          buffer: Buffer.from(
            'Data,Descrição,Valor\n03/11/2026,Pix Recebido,800',
          ),
        })
        await expect(
          page.getByText('extrato-confeitaria.csv', { exact: true }),
        ).toBeVisible()
        while (await page.locator('.sc-accordion-trigger[aria-expanded="false"]').count())
          await page
            .locator('.sc-accordion-trigger[aria-expanded="false"]')
            .first()
            .click()
      }
      await page.evaluate(() => document.fonts.ready)
      for (const width of [1440, 375]) {
        await page.setViewportSize({
          width,
          height: width === 375 ? 812 : 1000,
        })
        await page.evaluate(() => window.scrollTo(0, 0))
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true)
        if (width === 375) {
          expect(
            await page
              .locator('.sc-table')
              .evaluateAll((tables) =>
                tables.every(
                  (table) => table.scrollWidth <= table.clientWidth + 1,
                ),
              ),
          ).toBe(true)
          expect(
            await page
              .locator('.sc-button')
              .evaluateAll((buttons) =>
                buttons
                  .filter((b) => b.getClientRects().length)
                  .every((b) => b.getBoundingClientRect().height >= 44),
              ),
          ).toBe(true)
        }
        const audit = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze()
        expect(
          audit.violations.map((v) => ({
            id: v.id,
            nodes: v.nodes.map((n) => n.target),
          })),
        ).toEqual([])
        const prefix = `.superpowers/grupo-2/${screen.name}-${filled ? 'com-dados' : 'vazio'}-${width}`
        await page.screenshot({
          path: `${prefix}.png`,
          fullPage: true,
          animations: 'disabled',
          style: 'nextjs-portal{display:none!important}',
        })
        await page.screenshot({
          path: `${prefix}-preview.png`,
          animations: 'disabled',
          style: 'nextjs-portal{display:none!important}',
        })
      }
    }
    expect(errors).toEqual([])
  })
}
test('capture manifest includes all sixteen required images', async () => {
  const files = screens.flatMap((screen) =>
    ['vazio', 'com-dados'].flatMap((state) =>
      [375, 1440].map((width) => `${screen.name}-${state}-${width}.png`),
    ),
  )
  expect(files).toHaveLength(16)
  for (const file of files)
    expect((await stat(`.superpowers/grupo-2/${file}`)).size).toBeGreaterThan(
      1000,
    )
  await mkdir('.superpowers/grupo-2', { recursive: true })
  await writeFile(
    '.superpowers/grupo-2/manifest.json',
    JSON.stringify({ locale: 'pt-BR', screens: files }, null, 2),
  )
})

test('sidebar at 1366x768 keeps header and logout visible while navigation scrolls', async ({
  page,
}) => {
  await login(page)
  await fixtures(page, true)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/admin/dashboard')
  const sidebar = page.locator('.sc-sidebar')
  await expect(sidebar.getByLabel('Empresa', { exact: true })).toBeInViewport()
  await expect(
    sidebar.getByRole('button', { name: 'Sair', exact: true }),
  ).toBeInViewport()
  const nav = sidebar.getByRole('navigation')
  expect(await nav.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(
    true,
  )
  await nav.evaluate((el) => (el.scrollTop = el.scrollHeight))
  await expect(
    sidebar.getByRole('link', { name: 'Design system', exact: true }),
  ).toBeInViewport()
  await expect(sidebar.getByLabel('Empresa', { exact: true })).toBeInViewport()
  await expect(
    sidebar.getByRole('button', { name: 'Sair', exact: true }),
  ).toBeInViewport()
  await page.screenshot({
    path: '.superpowers/grupo-2/sidebar-1366x768.png',
    animations: 'disabled',
    style: 'nextjs-portal{display:none!important}',
  })
})

test('Portuguese month controls and compact cards work even in an English browser', async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: 'http://127.0.0.1:3107',
    locale: 'en-US',
    viewport: { width: 375, height: 812 },
  })
  const page = await context.newPage()
  await login(page)
  await fixtures(page, true)
  await page.goto('/admin/dashboard')
  await expect(page.getByLabel('Mês: mês', { exact: true })).toHaveText(
    /Novembro/,
  )
  await expect(
    page.getByLabel('Mês: mês', { exact: true }).locator('option:checked'),
  ).toHaveText(
    [
      'Janeiro',
      'Fevereiro',
      'Março',
      'Abril',
      'Maio',
      'Junho',
      'Julho',
      'Agosto',
      'Setembro',
      'Outubro',
      'Novembro',
      'Dezembro',
    ][Number(month.slice(5)) - 1],
  )
  expect(
    await page
      .locator('.sc-kpi-grid')
      .first()
      .evaluate(
        (el) => getComputedStyle(el).gridTemplateColumns.split(' ').length,
      ),
  ).toBe(2)
  const table = page.getByRole('table', {
    name: 'Vendas por semana no período',
  })
  await expect(table.getByText('R$ 3.300,00', { exact: true })).toBeVisible()
  expect(await table.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  )
  const requestedYears: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/dashboard/resumo?'))
      requestedYears.push(
        new URL(request.url()).searchParams.get('de')!.slice(0, 4),
      )
  })
  const yearInput = page.getByLabel('Mês: ano', { exact: true })
  await yearInput.fill('')
  await yearInput.pressSequentially('2027')
  await expect(yearInput).toHaveValue('2027')
  expect(requestedYears).toEqual([])
  const changed = page.waitForRequest((request) =>
    request.url().includes('/dashboard/resumo?de=2027-'),
  )
  await yearInput.press('Tab')
  await changed
  await expect(yearInput).toHaveValue('2027')
  expect(requestedYears).toEqual(['2027'])
  await context.close()
})

test('stock and user cards keep compact actions, neutral zero alerts and aligned footers', async ({
  page,
}) => {
  await login(page)
  await fixtures(page, false)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/admin/estoque')
  await expect(
    page.getByRole('heading', { name: 'Seu estoque começa aqui', exact: true }),
  ).toBeVisible()
  await expect(
    page
      .locator('.sc-stat')
      .filter({ has: page.getByText('Estoque baixo', { exact: true }) }),
  ).toHaveClass(/sc-tone--neutral/)
  await page.unrouteAll({ behavior: 'wait' })
  await fixtures(page, true)
  for (const screen of ['estoque', 'usuarios']) {
    await page.goto(`/admin/${screen}`)
    await expect(page.locator('.sc-item-card').first()).toBeVisible()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
    if (screen === 'usuarios')
      expect(
        await page
          .locator('.sc-user-actions')
          .first()
          .evaluate(
            (el) => getComputedStyle(el).gridTemplateColumns.split(' ').length,
          ),
      ).toBe(2)
    await page.screenshot({
      path: `.superpowers/grupo-2/${screen}-ajustes-375.png`,
      fullPage: true,
      animations: 'disabled',
      style: 'nextjs-portal{display:none!important}',
    })
    await page.setViewportSize({ width: 1440, height: 1000 })
    const tops = await page
      .locator('.sc-item-card .sc-card-footer')
      .evaluateAll((els) =>
        els.slice(0, 2).map((el) => el.getBoundingClientRect().bottom),
      )
    expect(tops).toHaveLength(2)
    expect(Math.abs(tops[0] - tops[1])).toBeLessThan(2)
    await page.screenshot({
      path: `.superpowers/grupo-2/${screen}-ajustes-1440.png`,
      fullPage: true,
      animations: 'disabled',
      style: 'nextjs-portal{display:none!important}',
    })
    await page.setViewportSize({ width: 375, height: 812 })
  }
})

test('reconciliation upload and drop preserve totals, report calculation and reset', async ({
  page,
}) => {
  await login(page)
  await fixtures(page, true)
  await page.goto('/admin/conciliacao')
  await page.addInitScript(() => {
    window.print = () => {}
  })
  await page.evaluate(() => {
    window.print = () => {}
  })
  const upload = page.getByLabel('Extratos', { exact: true })
  await upload.evaluate((el) => {
    const files = new DataTransfer()
    files.items.add(new File(['demo'], 'demo.csv', { type: 'text/csv' }))
    el.closest('label')!.dispatchEvent(
      new DragEvent('drop', { bubbles: true, dataTransfer: files }),
    )
  })
  await expect(
    page.getByText('extrato-confeitaria.csv', { exact: true }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Envio para o Contador', exact: true })
    .click()
  await expect(page.locator('.sc-print-report')).toContainText('R$ 1.500,00')
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.sc-print-report')).toBeVisible()
  await page.emulateMedia({ media: 'screen' })
  await page
    .getByRole('button', { name: 'Nova conciliação', exact: true })
    .click()
  await expect(
    page.getByRole('heading', {
      name: 'Vamos começar a conferência?',
      exact: true,
    }),
  ).toBeVisible()
})

test('cost entry, focus and month closing keep original payloads and guards', async ({
  page,
}) => {
  await login(page)
  await fixtures(page, true)
  let closed = false
  let created: unknown, closedBody: unknown
  await page.route('**/api/gestao/custos?**', (route) => {
    if (route.request().method() === 'POST') {
      created = route.request().postDataJSON()
      return route.fulfill({ json: { id: 'foto-custo-novo' } })
    }
    return route.fallback()
  })
  await page.route('**/api/gestao/custos/fechamento?**', (route) =>
    route.fulfill({
      json: closed ? { fechado_em: `${month}-07`, total: 1980 } : null,
    }),
  )
  await page.route('**/api/gestao/custos/fechar-mes?**', (route) => {
    closed = true
    closedBody = route.request().postDataJSON()
    return route.fulfill({
      json: {
        resumo: { totalVendas: 4200, totalCustos: 1980, lucratividade: 2220 },
      },
    })
  })
  await page.goto('/admin/custos')
  await expect(
    page.getByRole('button', { name: 'Expandir Todas', exact: true }),
  ).toBeVisible()
  await page.getByLabel('Data', { exact: true }).fill(`${month}-09`)
  await page
    .getByLabel('Categoria', { exact: true })
    .selectOption('Compras/Insumos')
  await page
    .getByLabel('Fornecedor', { exact: true })
    .fill('Fornecedor de demonstração')
  await page.getByLabel('Valor', { exact: true }).fill('12.5')
  await expect(page.getByLabel('Data', { exact: true })).toHaveValue(
    `09/${month.slice(5)}/${month.slice(0,4)}`,
  )
  await page.getByLabel('Valor', { exact: true }).press('Enter')
  await expect(page.getByLabel('Fornecedor', { exact: true })).toHaveValue('')
  await expect(page.getByLabel('Fornecedor', { exact: true })).toBeFocused()
  expect(created).toMatchObject({
    data: `${month}-09`,
    categoria: 'Compras/Insumos',
    fornecedor: 'Fornecedor de demonstração',
    descricao: 'Fornecedor de demonstração',
    valor: 12.5,
  })
  await page.getByRole('button', { name: 'Fechar mês', exact: true }).click()
  await page
    .getByRole('dialog', { name: 'Confirmar ação', exact: true })
    .getByRole('button', { name: 'Cancelar', exact: true })
    .click()
  expect(closed).toBe(false)
  await page.getByRole('button', { name: 'Fechar mês', exact: true }).click()
  await page
    .getByRole('dialog', { name: 'Confirmar ação', exact: true })
    .getByRole('button', { name: 'Confirmar', exact: true })
    .click()
  await expect(page.getByText(/Mês fechado em/)).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Registrar custo', exact: true }),
  ).toHaveCount(0)
  expect(closedBody).toEqual({ mes: month })
})

test('envelopes preserve negative history, generation and payroll-linked withdrawal payloads', async ({
  page,
}) => {
  await login(page)
  await fixtures(page, true)
  const generated: Record<string, unknown>[] = []
  let withdrawal: unknown
  await page.route('**/api/gestao/caixa?**', (route) => {
    if (route.request().method() === 'POST') {
      generated.push(route.request().postDataJSON())
      return route.fulfill({ json: { id: 'foto-reserva' } })
    }
    return route.fallback()
  })
  await page.route('**/api/gestao/envelope/retiradas?**', (route) => {
    withdrawal = route.request().postDataJSON()
    return route.fulfill({ json: { id: 'foto-retirada' } })
  })
  await page.goto('/admin/envelopes')
  await expect(
    page.locator('.sc-stat').filter({ hasText: 'Caixa ·' }),
  ).toHaveClass(/sc-tone--danger/)
  await expect(
    page.locator('.sc-stat').filter({ hasText: 'Caixa ·' }),
  ).toContainText('225,50')
  await expect(
    page.locator('.sc-envelope-person').filter({ hasText: 'Mileni' }),
  ).toContainText('Sem envelope')
  await page
    .getByRole('button', { name: 'Gerar envelopes da semana', exact: true })
    .click()
  await page
    .getByRole('dialog', { name: 'Confirmar ação', exact: true })
    .getByRole('button', { name: 'Cancelar', exact: true })
    .click()
  expect(generated).toEqual([])
  await page
    .getByRole('button', { name: 'Gerar envelopes da semana', exact: true })
    .click()
  await page
    .getByRole('dialog', { name: 'Confirmar ação', exact: true })
    .getByRole('button', { name: 'Confirmar', exact: true })
    .click()
  await expect.poll(() => generated.length).toBe(4)
  expect(generated.map((item) => [item.responsavel, item.valor])).toEqual([
    ['Dani', 728],
    ['Alex', 620],
    ['Florescer', 200],
    ['Alvaro Almeida', 500],
  ])
  expect(generated.every((item) => item.semana_inicio === `${month}-01`)).toBe(
    true,
  )
  await page
    .getByLabel('Colaborador', { exact: true })
    .selectOption('foto-dani')
  await page
    .getByLabel('Folha vinculada', { exact: true })
    .selectOption('foto-folha')
  await page.getByLabel('Valor', { exact: true }).fill('100')
  await page
    .getByRole('button', { name: 'Registrar retirada', exact: true })
    .click()
  await expect(page.getByLabel('Valor', { exact: true })).toHaveValue('')
  expect(withdrawal).toMatchObject({
    funcionario_id: 'foto-dani',
    folha_id: 'foto-folha',
    tipo: 'salario',
    valor: 100,
    descricao: 'Pagamento Salário',
  })
})
