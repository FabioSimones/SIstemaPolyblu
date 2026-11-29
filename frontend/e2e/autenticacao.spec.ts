import { expect, test, type Page } from '@playwright/test'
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

  await expect(page.getByRole('alert')).toContainText('Usuário ou senha incorretos')
  await expect(page.getByLabel('Senha')).toHaveValue('')
  await expect(page.getByLabel('Senha')).toBeFocused()

  // Login correto em seguida (também zera o contador de tentativas da conta).
  await page.getByLabel('Senha').fill(SENHA!)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: 'Área de trabalho' })).toBeVisible()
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
  await expect(page.getByRole('heading', { name: 'Área de trabalho' })).toBeVisible()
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
  await expect(page.getByRole('heading', { name: 'Área de trabalho' })).toBeVisible()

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
  await expect(page.getByRole('heading', { name: 'Área de trabalho' })).toBeVisible()
  expect(tokensEnviados.at(-1)).toBeTruthy()
  expect(tokensEnviados.at(-1)).not.toBe(tokenDoLogout)
  await sair(page)
  await expect(page.getByText('Você saiu do Polyline.')).toBeVisible()
})

test('controle de conta: nome acessível, teclado, Esc, clique fora, conteúdo fechado fora do Tab e logout real', async ({ page }) => {
  await page.goto('/entrar')
  await entrar(page, 'supervisor', SENHA!)
  await expect(page.getByRole('heading', { name: 'Área de trabalho' })).toBeVisible()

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
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Você saiu do Polyline.')).toBeVisible()
  await page.goto('/')
  await expect(page).toHaveURL(/\/entrar$/)
})

test('sessão encerrada no servidor: ao sair, a interface avisa que a sessão expirou', async ({ page, context }) => {
  await page.goto('/entrar')
  await entrar(page, 'gerente', SENHA!)
  await expect(page.getByRole('heading', { name: 'Área de trabalho' })).toBeVisible()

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
