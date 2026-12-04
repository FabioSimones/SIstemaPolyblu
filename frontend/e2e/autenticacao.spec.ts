import { expect, test, type Locator, type Page } from '@playwright/test'
import { senhaDasContasDeTeste } from './credenciais'

// Integração com o backend REAL pelo proxy /api do Vite, com as contas fictícias criadas pela própria API.
const SENHA = senhaDasContasDeTeste()

test.beforeEach(() => {
  test.skip(!SENHA, 'Execute pelo ambiente efêmero (e2e/integracao-efemera.ps1), que define POLYLINE_E2E_SENHA.')
})

async function entrar(pagina: Page, usuario: string, senha: string) {
  await pagina.getByLabel('Usuário').fill(usuario)
  await pagina.getByLabel('Senha').fill(senha)
  await pagina.getByRole('button', { name: 'Entrar' }).click()
}

/** Sair como uma pessoa: abre o controle de conta e aciona "Sair". */
async function sair(pagina: Page) {
  await pagina.getByRole('button', { name: /^Conta de / }).click()
  await pagina.getByRole('button', { name: 'Sair' }).click()
}

/** A notificação visível (região única do Sonner), já no lugar final: mede depois da transição de entrada. */
async function notificacao(pagina: Page) {
  // A anterior da mesma operação sai (data-removed) quando a nova entra: nunca duas cópias ativas.
  const item = pagina.getByRole('region', { name: 'Notificações (Alt+T)' }).locator('[data-sonner-toast]:not([data-removed="true"])')
  await expect(item).toHaveCount(1)
  await expect(item).toHaveAttribute('data-mounted', 'true')
  await pagina.waitForTimeout(250) // transição de 180 ms
  return item
}

/** A notificação não fica sobre nenhum dos alvos (campos, botões, controle de conta). */
async function naoCobre(aviso: Locator, alvos: Locator[]) {
  const a = (await aviso.boundingBox())!
  for (const alvo of alvos) {
    const b = (await alvo.boundingBox())!
    const sobrepoe = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
    expect(sobrepoe, `notificação sobre ${alvo.toString()}`).toBe(false)
  }
}

async function semRolagemLateral(pagina: Page) {
  const { largura, visivel } = await pagina.evaluate(() => ({
    largura: document.documentElement.scrollWidth,
    visivel: document.documentElement.clientWidth,
  }))
  expect(largura).toBeLessThanOrEqual(visivel)
}

test('acesso anônimo à área protegida leva à tela de entrada, sem rolagem lateral', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/entrar$/)
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible()
  await semRolagemLateral(page)
})

test('teclado: Tab percorre usuário, senha e botão; envio vazio associa os erros e foca o usuário', async ({ page }) => {
  await page.goto('/entrar')
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Usuário')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Senha')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeFocused()
  await page.keyboard.press('Enter')

  await expect(page.getByLabel('Usuário')).toBeFocused()
  await expect(page.getByLabel('Usuário')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('Informe o usuário.')).toBeVisible()
  await expect(page.getByText('Informe a senha.')).toBeVisible()
})

test('login inválido: mensagem genérica, senha limpa e foco na senha; depois o login correto funciona', async ({ page }) => {
  await page.goto('/entrar')
  await entrar(page, 'operador', 'senha-errada-do-teste')

  await expect(await notificacao(page)).toContainText('Usuário ou senha incorretos')
  await expect(page.getByLabel('Senha')).toHaveValue('')
  await expect(page.getByLabel('Senha')).toBeFocused()

  // Login correto em seguida (também zera o contador de tentativas da conta).
  await page.getByLabel('Senha').fill(SENHA!)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: 'Mural' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Conta de operador' })).toBeVisible()
  await sair(page)
  await expect(page.getByText('Você saiu do Polyline.')).toBeVisible()
})

test('login válido, sessão preservada ao atualizar, logout, acesso posterior negado e novo token CSRF', async ({ page }) => {
  const chamadas: string[] = []
  const tokensEnviados: string[] = []
  page.on('request', (r) => {
    if (!r.url().includes('/api/auth/')) return
    chamadas.push(`${r.method()} ${new URL(r.url()).pathname}`)
    const token = r.headers()['x-xsrf-token']
    if (r.method() === 'POST' && token) tokensEnviados.push(token)
  })

  await page.goto('/entrar')
  await entrar(page, 'supervisor', SENHA!)
  await expect(page.getByRole('heading', { name: 'Mural' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Conta de supervisor' })).toBeVisible()
  expect(chamadas.indexOf('GET /api/auth/csrf')).toBeLessThan(chamadas.indexOf('POST /api/auth/login'))
  await semRolagemLateral(page)

  // Cookie de sessão HttpOnly (invisível ao JavaScript) e nada guardado no armazenamento do navegador.
  const armazenamento = await page.evaluate(() => ({
    sessaoVisivel: document.cookie.includes('POLYLINE_SESSAO'),
    local: localStorage.length,
    sessao: sessionStorage.length,
  }))
  expect(armazenamento).toEqual({ sessaoVisivel: false, local: 0, sessao: 0 })

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Mural' })).toBeVisible()

  await sair(page)
  await expect(page.getByText('Você saiu do Polyline.')).toBeVisible()
  // O login emite um token novo: o logout usou um token diferente do enviado no login.
  expect(tokensEnviados).toHaveLength(2)
  expect(tokensEnviados[1]).not.toBe(tokensEnviados[0])
  await page.goto('/')
  await expect(page).toHaveURL(/\/entrar$/)

  // Depois do logout, o novo login usa o token CSRF atual emitido pela API (diferente do usado antes) e é aceito.
  const tokenDoLogout = tokensEnviados.at(-1)
  await entrar(page, 'supervisor', SENHA!)
  await expect(page.getByRole('heading', { name: 'Mural' })).toBeVisible()
  expect(tokensEnviados.at(-1)).toBeTruthy()
  expect(tokensEnviados.at(-1)).not.toBe(tokenDoLogout)
  await sair(page)
  await expect(page.getByText('Você saiu do Polyline.')).toBeVisible()
})

test('controle de conta: nome acessível, teclado, Esc, clique fora, conteúdo fechado fora do Tab e logout real', async ({ page }) => {
  await page.goto('/entrar')
  await entrar(page, 'supervisor', SENHA!)
  await expect(page.getByRole('heading', { name: 'Mural' })).toBeVisible()

  const conta = page.getByRole('button', { name: 'Conta de supervisor' })
  const botaoSair = page.getByRole('button', { name: 'Sair' })
  await expect(conta).toHaveAttribute('aria-expanded', 'false')
  await expect(botaoSair).toBeHidden()

  // Fechado: o Tab passa pelo controle sem entrar no painel.
  await conta.focus()
  await page.keyboard.press('Tab')
  await expect(conta).not.toBeFocused()
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest('[aria-label="Sua conta"]')))).toBe(false)

  // Teclado: Enter abre, Tab entra no painel, Esc fecha e devolve o foco ao controle.
  await conta.focus()
  await page.keyboard.press('Enter')
  await expect(conta).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('group', { name: 'Sua conta' })).toContainText('Função: Supervisor')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Imagem do perfil' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(botaoSair).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(conta).toHaveAttribute('aria-expanded', 'false')
  await expect(conta).toBeFocused()
  await expect(botaoSair).toBeHidden()

  // Ponteiro: clique fora fecha.
  await conta.click()
  await expect(botaoSair).toBeVisible()
  // Fora do painel nos dois tamanhos: canto inferior esquerdo (no celular, o painel aberto cobre o título e o texto).
  const tela = page.viewportSize()!
  await page.mouse.click(12, tela.height - 12)
  await expect(conta).toHaveAttribute('aria-expanded', 'false')
  await expect(botaoSair).toBeHidden()

  // Logout real pelo teclado.
  await conta.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab') // Imagem do perfil
  await page.keyboard.press('Tab') // Sair
  await page.keyboard.press('Enter')
  await expect(page.getByText('Você saiu do Polyline.')).toBeVisible()
  await page.goto('/')
  await expect(page).toHaveURL(/\/entrar$/)
})

test('sessão encerrada no servidor: ao sair, a interface avisa que a sessão expirou', async ({ page, context }) => {
  await page.goto('/entrar')
  await entrar(page, 'gerente', SENHA!)
  await expect(page.getByRole('heading', { name: 'Mural' })).toBeVisible()

  await context.clearCookies({ name: 'POLYLINE_SESSAO' }) // a sessão deixa de existir para o servidor
  await sair(page)

  await expect(page.getByText('Sua sessão expirou. Entre de novo para continuar.')).toBeVisible()
  await expect(page).toHaveURL(/\/entrar/)
})

test('API indisponível na verificação inicial: informa e permite tentar de novo', async ({ page }) => {
  await page.route('**/api/auth/eu', (rota) => rota.abort('connectionrefused'))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Servidor indisponível' })).toBeVisible()
  await expect(page).toHaveURL(/\/$/)

  await page.unroute('**/api/auth/eu')
  await page.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(page).toHaveURL(/\/entrar$/)
})

test('notificação de erro na entrada: não cobre campos nem botão (também em janela baixa), não move a página, não toma o foco e fecha pelo botão', async ({ page }) => {
  await page.goto('/entrar')
  const largura = page.viewportSize()!.width
  const alvos = [page.getByLabel('Usuário'), page.getByLabel('Senha'), page.getByRole('button', { name: 'Entrar' })]

  // 560 px de altura: janela baixa no desktop e, no celular, a área que sobra com o teclado virtual aberto.
  for (const altura of [page.viewportSize()!.height, 700, 560]) {
    await page.setViewportSize({ width: largura, height: altura })
    const antes = await page.getByLabel('Usuário').boundingBox()
    await Promise.all([page.waitForResponse('**/api/auth/login'), entrar(page, 'operador', 'senha-errada-do-teste')])
    const aviso = await notificacao(page)
    await expect(aviso).toContainText('Usuário ou senha incorretos')
    await naoCobre(aviso, alvos)
    expect(await page.getByLabel('Usuário').boundingBox()).toEqual(antes)
    await expect(page.getByLabel('Senha')).toBeFocused()
  }

  await page.getByRole('button', { name: 'Fechar notificação' }).click()
  await expect(page.getByRole('region', { name: 'Notificações (Alt+T)' }).getByRole('listitem')).toHaveCount(0)

  // Login correto no fim: zera o contador de tentativas da conta.
  await page.getByLabel('Senha').fill(SENHA!)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: 'Mural' })).toBeVisible()
})

test('falha ao sair: notificação abaixo do cabeçalho, controle de conta fechado e, reaberto, o painel fica por cima', async ({ page }) => {
  await page.goto('/entrar')
  await entrar(page, 'supervisor', SENHA!)
  await expect(page.getByRole('heading', { name: 'Mural' })).toBeVisible()

  await page.route('**/api/auth/logout', (rota) => rota.abort('connectionrefused'))
  await sair(page)
  const aviso = await notificacao(page)
  await expect(aviso).toContainText('Não foi possível sair')
  const conta = page.getByRole('button', { name: 'Conta de supervisor' })
  await expect(conta).toHaveAttribute('aria-expanded', 'false')
  await naoCobre(aviso, [conta, page.locator('header')])

  await conta.click()
  const botaoSair = page.getByRole('button', { name: 'Sair' })
  await expect(botaoSair).toBeVisible()
  const b = (await botaoSair.boundingBox())!
  const noTopo = await page.evaluate(([x, y]) => Boolean(document.elementFromPoint(x!, y!)?.closest('[aria-label="Sua conta"]')), [b.x + b.width / 2, b.y + b.height / 2])
  expect(noTopo).toBe(true)

  await page.unroute('**/api/auth/logout')
  await botaoSair.click()
  await expect(page.getByText('Você saiu do Polyline.')).toBeVisible()
})
