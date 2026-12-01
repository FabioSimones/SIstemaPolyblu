import { expect, test, type Page } from '@playwright/test'
import { senhaDasContasDeTeste } from './credenciais'

// Navegação por módulos com o backend REAL (ambiente efêmero). Desktop: barra de módulos e menu lateral.
// Celular: botão de menu e painel <dialog> modal.
const SENHA = senhaDasContasDeTeste()

test.beforeEach(() => {
  test.skip(!SENHA, 'Execute pelo ambiente efêmero (e2e/integracao-efemera.ps1), que define POLYLINE_E2E_SENHA.')
})

async function entrarEm(pagina: Page, caminho: string, titulo: string) {
  await pagina.goto(caminho)
  await pagina.getByLabel('Usuário').fill('supervisor')
  await pagina.getByLabel('Senha').fill(SENHA!)
  await pagina.getByRole('button', { name: 'Entrar' }).click()
  await expect(pagina.getByRole('heading', { level: 1, name: titulo })).toBeVisible()
}

async function semRolagemLateral(pagina: Page) {
  const { largura, visivel } = await pagina.evaluate(() => ({
    largura: document.documentElement.scrollWidth,
    visivel: document.documentElement.clientWidth,
  }))
  expect(largura).toBeLessThanOrEqual(visivel)
}

const titulo = (pagina: Page, nome: string) => pagina.getByRole('heading', { level: 1, name: nome })

test.describe('desktop', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'só no desktop'))

  test('barra de módulos e menu lateral: ativo destacado, "Em breve" sem link, sem rolagem lateral (1440 e 1024)', async ({ page }) => {
    await entrarEm(page, '/laminacao/perfis', 'Perfis')
    const modulos = page.getByRole('navigation', { name: 'Módulos' })
    await expect(modulos).toBeVisible()
    await expect(modulos.getByRole('link')).toHaveCount(1)
    await expect(modulos.getByRole('link', { name: 'Laminação' })).toHaveAttribute('aria-current', 'true')
    await expect(modulos).toContainText('Extrusão Em breve')
    const lateral = page.getByRole('complementary')
    await expect(lateral.getByRole('link', { name: 'Perfis' })).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('button', { name: 'Abrir menu' })).toBeHidden()

    for (const largura of [1440, 1024]) {
      await page.setViewportSize({ width: largura, height: 900 })
      await expect(modulos).toBeVisible()
      await expect(lateral).toBeVisible()
      await semRolagemLateral(page)
    }
  })

  test('recolher: faixa de ícones, conteúdo ocupa o espaço, nome visível no hover e no foco; expandir volta', async ({ page }) => {
    await entrarEm(page, '/laminacao/ordens-de-producao', 'Ordens de produção')
    const lateral = page.getByRole('complementary')
    const conteudo = page.locator('main')
    const antes = (await conteudo.boundingBox())!

    await lateral.getByRole('button', { name: 'Recolher menu' }).click()
    const depois = (await conteudo.boundingBox())!
    expect((await lateral.boundingBox())!.width).toBeLessThanOrEqual(80)
    expect(depois.width).toBeGreaterThan(antes.width + 150)
    expect(depois.x).toBeLessThan(antes.x)

    // Hover mostra o nome ao lado do ícone; o foco pelo teclado também.
    const perfis = lateral.getByRole('link', { name: 'Perfis' })
    const etiqueta = perfis.locator('span')
    await perfis.hover()
    await expect(etiqueta).toHaveCSS('opacity', '1')
    await page.mouse.move(900, 600)
    await expect(etiqueta).toHaveCSS('opacity', '0')
    await lateral.getByRole('link', { name: 'Conferência' }).focus()
    await page.keyboard.press('Tab') // foco de teclado (focus-visible) no próximo item
    await expect(perfis).toBeFocused()
    await expect(etiqueta).toHaveCSS('opacity', '1')
    const caixa = (await etiqueta.boundingBox())!
    expect(caixa.x).toBeGreaterThan((await lateral.boundingBox())!.x + 40) // ao lado da faixa, não embaixo

    await lateral.getByRole('button', { name: 'Expandir menu' }).click()
    expect((await conteudo.boundingBox())!.width).toBeCloseTo(antes.width, 0)
  })

  test('janela baixa (1440 × 560): todas as funções e o botão de recolher alcançáveis, sem rolagem lateral', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 560 })
    await entrarEm(page, '/laminacao/ordens-de-producao', 'Ordens de produção')
    const lateral = page.getByRole('complementary')
    for (const nome of ['Ordens de produção', 'Conferência', 'Perfis', 'Cores da base', 'Lâminas e acabamentos']) {
      await lateral.getByRole('link', { name: nome }).scrollIntoViewIfNeeded()
      await expect(lateral.getByRole('link', { name: nome })).toBeInViewport()
    }
    await lateral.getByRole('button', { name: 'Recolher menu' }).scrollIntoViewIfNeeded()
    await expect(lateral.getByRole('button', { name: 'Recolher menu' })).toBeInViewport()
    await semRolagemLateral(page)
  })

  test('controle de conta e notificação convivem com a navegação', async ({ page }) => {
    await entrarEm(page, '/laminacao/perfis', 'Perfis')
    const conta = page.getByRole('button', { name: 'Conta de supervisor' })
    await conta.click()
    const botaoSair = page.getByRole('button', { name: 'Sair' })
    const b = (await botaoSair.boundingBox())!
    const noTopo = await page.evaluate(([x, y]) => Boolean(document.elementFromPoint(x!, y!)?.closest('[aria-label="Sua conta"]')), [b.x + b.width / 2, b.y + b.height / 2])
    expect(noTopo).toBe(true)

    // Falha ao sair: notificação abaixo do cabeçalho, fora do menu lateral, e o foco vai ao título da página.
    await page.route('**/api/auth/logout', (rota) => rota.abort('connectionrefused'))
    await botaoSair.click()
    const aviso = page.getByRole('region', { name: 'Notificações (Alt+T)' }).getByRole('listitem')
    await expect(aviso).toContainText('Não foi possível sair')
    await page.waitForTimeout(250)
    const a = (await aviso.boundingBox())!
    const cab = (await page.locator('header').boundingBox())!
    const lat = (await page.getByRole('complementary').boundingBox())!
    expect(a.y).toBeGreaterThanOrEqual(cab.y + cab.height)
    expect(a.x).toBeGreaterThan(lat.x + lat.width)
    await expect(titulo(page, 'Perfis')).toBeFocused()
    await page.unroute('**/api/auth/logout')
  })
})

// Tablet na horizontal só com toque: hasTouch faz o Edge informar "(any-hover: none)", como num tablet sem mouse.
test.describe('tablet na horizontal, só toque', () => {
  test.use({ hasTouch: true, viewport: { width: 1180, height: 820 } })
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'roda uma vez, no projeto desktop'))

  test('menu lateral sempre expandido, nomes legíveis sem hover nem foco, sem botão de recolher (1180 e 1024)', async ({ page }) => {
    await entrarEm(page, '/laminacao/ordens-de-producao', 'Ordens de produção')
    expect(await page.evaluate(() => matchMedia('(any-hover: none)').matches)).toBe(true)
    const lateral = page.getByRole('complementary')

    for (const tamanho of [{ width: 1180, height: 820 }, { width: 1024, height: 768 }]) {
      await page.setViewportSize(tamanho)
      await expect(lateral).toBeVisible()
      await expect(page.getByRole('button', { name: 'Abrir menu' })).toBeHidden()
      await expect(lateral.getByRole('button', { name: /menu/ })).toHaveCount(0)
      const faixa = (await lateral.boundingBox())!
      expect(faixa.width).toBeGreaterThan(200)
      for (const nome of ['Ordens de produção', 'Conferência', 'Perfis', 'Cores da base', 'Lâminas e acabamentos']) {
        const etiqueta = lateral.getByRole('link', { name: nome }).locator('span')
        await expect(etiqueta).toHaveText(nome)
        await expect(etiqueta).toHaveCSS('opacity', '1')
        const caixa = (await etiqueta.boundingBox())!
        expect(caixa.x + caixa.width).toBeLessThanOrEqual(faixa.x + faixa.width) // dentro do menu, sem corte
        expect(caixa.height).toBeLessThan(24) // uma linha
      }
      await semRolagemLateral(page)
    }

    await lateral.getByRole('link', { name: 'Perfis' }).tap()
    await expect(titulo(page, 'Perfis')).toBeVisible()
    await expect(lateral.getByRole('link', { name: 'Perfis' })).toHaveAttribute('aria-current', 'page')
  })
})

test.describe('celular', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'celular', 'só no celular'))

  test('cabeçalho com o nome do módulo e o botão de menu; sem barra, sem menu lateral e sem rolagem lateral', async ({ page }) => {
    await entrarEm(page, '/laminacao/perfis', 'Perfis')
    await expect(page.locator('header')).toContainText('Laminação')
    await expect(page.getByRole('button', { name: 'Abrir menu' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Conta de supervisor' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Módulos' })).toBeHidden()
    await expect(page.getByRole('complementary')).toBeHidden()
    for (const [largura, altura] of [[390, 844], [390, 560], [320, 560]] as const) {
      await page.setViewportSize({ width: largura, height: altura })
      await semRolagemLateral(page)
      const cab = (await page.locator('header').boundingBox())!
      expect(cab.height).toBeLessThanOrEqual(72) // uma linha só, mesmo em 320 px
    }
  })

  test('painel: teclado, foco preso, fundo inerte e sem rolagem, Esc e fundo fecham, foco volta ao botão', async ({ page }) => {
    await entrarEm(page, '/laminacao/perfis', 'Perfis')
    const abrir = page.getByRole('button', { name: 'Abrir menu' })
    const painel = page.getByRole('dialog', { name: 'Menu' })

    await abrir.focus()
    await page.keyboard.press('Enter')
    await expect(painel).toBeVisible()
    await expect(abrir).toHaveAttribute('aria-expanded', 'true')
    await expect(painel.getByRole('button', { name: 'Fechar menu' })).toBeFocused()
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe('hidden')

    // O Tab percorre só o painel: nunca chega ao conteúdo de fundo.
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press('Tab')
      expect(await page.evaluate(() => Boolean(document.activeElement?.closest('dialog')) || document.activeElement === document.body)).toBe(true)
    }

    await page.keyboard.press('Escape')
    await expect(painel).toBeHidden()
    await expect(abrir).toBeFocused()
    await expect(abrir).toHaveAttribute('aria-expanded', 'false')

    // Fundo escurecido (à direita do painel) fecha, sem acionar nada atrás dele.
    await abrir.click()
    await expect(painel).toBeVisible()
    const p = (await painel.boundingBox())!
    await page.mouse.click(p.x + p.width + 10, 400)
    await expect(painel).toBeHidden()
    await expect(titulo(page, 'Perfis')).toBeVisible()
  })

  test('escolher uma página fecha o painel e leva o foco ao título; voltar, avançar e atualizar mantêm o módulo e a página', async ({ page }) => {
    await entrarEm(page, '/laminacao/perfis', 'Perfis')
    await page.getByRole('button', { name: 'Abrir menu' }).click()
    const painel = page.getByRole('dialog', { name: 'Menu' })
    await expect(painel.getByRole('link', { name: 'Perfis' })).toHaveAttribute('aria-current', 'page')
    await painel.getByRole('link', { name: 'Ordens de produção' }).click()
    await expect(painel).toBeHidden()
    await expect(titulo(page, 'Ordens de produção')).toBeFocused()

    await page.goBack()
    await expect(titulo(page, 'Perfis')).toBeVisible()
    await page.goForward()
    await expect(titulo(page, 'Ordens de produção')).toBeVisible()
    await page.reload()
    await expect(titulo(page, 'Ordens de produção')).toBeVisible()
    await expect(page.locator('header')).toContainText('Laminação')
    await expect(page).toHaveTitle('Ordens de produção — Laminação — Polyline')
  })

  test('janela baixa (390 × 560): o painel rola por dentro e alcança a última função', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 560 })
    await entrarEm(page, '/laminacao/perfis', 'Perfis')
    await page.getByRole('button', { name: 'Abrir menu' }).click()
    const ultima = page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Lâminas e acabamentos' })
    await ultima.scrollIntoViewIfNeeded()
    await expect(ultima).toBeInViewport()
    await ultima.click()
    await expect(titulo(page, 'Lâminas e acabamentos')).toBeVisible()
    await semRolagemLateral(page)
  })

  test('movimento reduzido: o painel abre sem deslocamento', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await entrarEm(page, '/laminacao/perfis', 'Perfis')
    await page.getByRole('button', { name: 'Abrir menu' }).click()
    const painel = page.getByRole('dialog', { name: 'Menu' })
    await expect(painel).toBeVisible()
    expect(await painel.evaluate((el) => getComputedStyle(el).transform)).toBe('none')
  })

  test('a janela que passa a largura de computador fecha o painel e libera a rolagem', async ({ page }) => {
    await entrarEm(page, '/laminacao/perfis', 'Perfis')
    await page.getByRole('button', { name: 'Abrir menu' }).click()
    const painel = page.getByRole('dialog', { name: 'Menu' })
    await expect(painel).toBeVisible()

    await page.setViewportSize({ width: 1100, height: 800 })
    await expect(painel).toBeHidden()
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).not.toBe('hidden')
    await expect(page.getByRole('complementary')).toBeVisible()
  })
})
