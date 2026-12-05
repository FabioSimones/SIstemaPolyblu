import { randomBytes } from 'node:crypto'
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test'
import { senhaDasContasDeTeste } from './credenciais'
import { semRolagemLateral } from './rolagem'
import { METODOS, abrirComTextoAmpliado, foraDaTela, textoNormal } from './texto-ampliado'

// Administração de usuários com o backend REAL (ambiente efêmero). As contas fictícias admin/gerente/supervisor/operador/
// ajudante são compartilhadas com as outras specs e nunca são alteradas aqui: cada teste cadastra as próprias contas,
// com senhas aleatórias desta execução (nunca exibidas nem gravadas) e dados pessoais fictícios.
const SENHA = senhaDasContasDeTeste()

test.beforeEach(() => {
  test.skip(!SENHA, 'Execute pelo ambiente efêmero (e2e/integracao-efemera.ps1), que define POLYLINE_E2E_SENHA.')
})

const senhaAleatoria = () => 'E2e-' + randomBytes(12).toString('base64url')
const nomeNovo = (prefixo: string) => `${prefixo}-${randomBytes(4).toString('hex')}`
const titulo = (pagina: Page, nome: string) => pagina.getByRole('heading', { level: 1, name: nome })
// Nascimento fictício a 15 dias de hoje: o aniversário nunca é hoje, e a modal do mural não aparece nos outros fluxos.
const daquiA15Dias = new Date(Date.now() + 15 * 864e5)
const NASCIMENTO = `1990-${String(daquiA15Dias.getMonth() + 1).padStart(2, '0')}-${String(Math.min(daquiA15Dias.getDate(), 28)).padStart(2, '0')}`

async function entrar(pagina: Page, usuario: string, senha: string, caminho = '/') {
  await pagina.goto(caminho)
  await pagina.getByLabel('Usuário').fill(usuario)
  await pagina.getByLabel('Senha', { exact: true }).fill(senha)
  await pagina.getByRole('button', { name: 'Entrar' }).click()
}

async function sair(pagina: Page) {
  await pagina.getByRole('button', { name: /^Conta de / }).click()
  await pagina.getByRole('button', { name: 'Sair' }).click()
  await expect(titulo(pagina, 'Entrar')).toBeVisible()
}

/** Cadastra pela tela (com nome completo e nascimento fictícios) e devolve a senha temporária usada. */
async function cadastrar(pagina: Page, usuario: string, perfil: string) {
  const temporaria = senhaAleatoria()
  await pagina.goto('/administracao/usuarios/novo')
  await expect(titulo(pagina, 'Cadastrar usuário')).toBeVisible()
  await pagina.getByLabel('Nome completo').fill('Pessoa Fictícia ' + usuario)
  await pagina.getByLabel('Data de nascimento').fill(NASCIMENTO)
  await pagina.getByLabel('Nome de usuário').fill(usuario)
  // TJU4: a dica não fala mais em "diferente do nome completo".
  await expect(pagina.getByLabel('Nome de usuário')).toHaveAccessibleDescription(
    'Usado para entrar no sistema. Letras sem acento, números, ponto, sublinhado ou hífen. Por exemplo: maria.souza',
  )
  await pagina.getByLabel('Perfil').selectOption(perfil)
  await pagina.getByLabel('Senha temporária').fill(temporaria)
  await pagina.getByRole('button', { name: 'Cadastrar usuário' }).click()
  await expect(titulo(pagina, usuario)).toBeVisible()
  return temporaria
}

/** Primeiro acesso: só a troca de senha; devolve a senha definitiva. */
async function trocarSenhaTemporaria(pagina: Page, usuario: string, temporaria: string) {
  await entrar(pagina, usuario, temporaria)
  await expect(titulo(pagina, 'Troque sua senha')).toBeVisible()
  await expect(pagina.getByRole('navigation', { name: 'Navegação', exact: true })).toHaveCount(0)
  const definitiva = senhaAleatoria()
  await pagina.getByLabel('Senha temporária').fill(temporaria)
  await pagina.getByLabel('Nova senha', { exact: true }).fill(definitiva)
  await pagina.getByLabel('Confirme a nova senha').fill(definitiva)
  await pagina.getByRole('button', { name: 'Trocar senha' }).click()
  await expect(titulo(pagina, 'Mural')).toBeVisible()
  return definitiva
}

async function novaPagina(navegador: Browser, pagina: Page) {
  const contexto = await navegador.newContext({ baseURL: test.info().project.use.baseURL!, viewport: pagina.viewportSize() })
  return contexto.newPage()
}

test.describe('desktop', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'só no desktop'))

  test('cadastro com senha temporária e troca obrigatória no primeiro acesso, registrada no histórico', async ({ page }) => {
    await entrar(page, 'admin', SENHA!)
    await expect(titulo(page, 'Mural')).toBeVisible()
    const usuario = nomeNovo('e2e-op')
    const temporaria = await cadastrar(page, usuario, 'Operador')
    await expect(page.getByText('Temporária: troca pendente no próximo acesso')).toBeVisible()
    await sair(page)

    // Antes da troca, nem pelo endereço direto um módulo abre.
    await entrar(page, usuario, temporaria, '/laminacao/perfis')
    await expect(titulo(page, 'Troque sua senha')).toBeVisible()
    await sair(page)
    await trocarSenhaTemporaria(page, usuario, temporaria)
    await expect(page.getByRole('list', { name: 'Módulos' }).getByRole('link', { name: 'Administração' })).toHaveCount(0)
    await sair(page)

    await entrar(page, 'admin', SENHA!)
    await expect(titulo(page, 'Mural')).toBeVisible()
    await page.goto('/administracao/usuarios')
    await page.getByRole('link', { name: usuario }).click()
    const historico = page.getByRole('region', { name: 'Histórico' })
    await expect(historico.getByRole('listitem')).toHaveCount(2)
    await expect(historico.getByRole('listitem').first()).toContainText('Troca da própria senha')
    await expect(historico.getByRole('listitem').last()).toContainText('Cadastro com o perfil Operador por admin')
  })

  test('usuário conectado inativado por outro gestor perde a sessão; reativação não a devolve', async ({ page, browser }) => {
    await entrar(page, 'admin', SENHA!)
    await expect(titulo(page, 'Mural')).toBeVisible()
    const usuario = nomeNovo('e2e-sup')
    const temporaria = await cadastrar(page, usuario, 'Supervisor')

    const outra = await novaPagina(browser, page)
    const definitiva = await trocarSenhaTemporaria(outra, usuario, temporaria)
    await outra.goto('/administracao/usuarios')
    await expect(titulo(outra, 'Usuários')).toBeVisible()

    // O Admin inativa, com confirmação.
    await page.goto('/administracao/usuarios')
    await page.getByRole('link', { name: usuario }).click()
    await page.getByRole('button', { name: 'Inativar' }).click()
    const dialogo = page.getByRole('dialog', { name: `Inativar ${usuario}?` })
    await expect(dialogo).toBeVisible()
    await dialogo.getByRole('button', { name: 'Inativar' }).click()
    await expect(page.getByText(`Usuário ${usuario} inativado.`)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Reativar' })).toBeVisible()

    // A próxima requisição da sessão antiga é recusada: volta à entrada com o aviso de sessão expirada.
    await outra.getByRole('link', { name: 'Cadastrar usuário' }).click()
    await expect(titulo(outra, 'Entrar')).toBeVisible()
    await expect(outra.getByText('Sessão expirada')).toBeVisible()
    await entrar(outra, usuario, definitiva)
    await expect(outra.getByText('Usuário ou senha incorretos', { exact: false })).toBeVisible()

    // Reativar: a sessão antiga não volta; um login novo funciona.
    await page.getByRole('button', { name: 'Reativar' }).click()
    await page.getByRole('dialog', { name: `Reativar ${usuario}?` }).getByRole('button', { name: 'Reativar' }).click()
    await expect(page.getByText(`Usuário ${usuario} reativado.`)).toBeVisible()
    await entrar(outra, usuario, definitiva)
    await expect(titulo(outra, 'Mural')).toBeVisible()
    await outra.context().close()
  })

  test('recusas de permissão sem "Tentar de novo": a própria conta (403) e conta fora da hierarquia (404)', async ({ page, browser }) => {
    await entrar(page, 'admin', SENHA!)
    await expect(titulo(page, 'Mural')).toBeVisible()
    const usuario = nomeNovo('e2e-sup')
    const temporaria = await cadastrar(page, usuario, 'Supervisor')
    const propria = new URL(page.url()).pathname
    await page.goto('/administracao/usuarios')
    // Conta de perfil acima do Supervisor, fora da hierarquia dele: a do gerente fictício.
    const doGerente = await page.getByRole('link', { name: 'gerente', exact: true }).getAttribute('href')

    const outra = await novaPagina(browser, page)
    await trocarSenhaTemporaria(outra, usuario, temporaria)
    for (const [caminho, mensagem] of [
      [propria, 'Sua própria conta não é alterada por esta tela. Peça a outro gestor.'],
      [doGerente!, 'Usuário não encontrado entre as contas que você gerencia. Volte à lista e abra de novo.'],
    ] as const) {
      await outra.goto(caminho)
      const alerta = outra.getByRole('alert').filter({ hasText: mensagem })
      await expect(alerta).toBeVisible()
      await expect(alerta.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0)
      await alerta.getByRole('link', { name: 'Voltar à lista' }).click()
      await expect(titulo(outra, 'Usuários')).toBeVisible()
    }
    await outra.context().close()
  })

  test('Gerente só atribui Supervisor, Operador e Ajudante; Operador não vê nem acessa a Administração', async ({ page }) => {
    await entrar(page, 'gerente', SENHA!)
    await expect(titulo(page, 'Mural')).toBeVisible()
    await page.goto('/administracao/usuarios/novo')
    await expect(page.getByLabel('Perfil').getByRole('option')).toHaveText(['Escolha o perfil', 'Supervisor', 'Operador', 'Ajudante de operador'])
    await page.goto('/administracao/usuarios')
    await expect(page.getByRole('link', { name: 'admin', exact: true })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'gerente', exact: true })).toHaveCount(0)
    await sair(page)

    await entrar(page, 'operador', SENHA!)
    await expect(titulo(page, 'Mural')).toBeVisible()
    await expect(page.getByRole('list', { name: 'Módulos' }).getByRole('link', { name: 'Administração' })).toHaveCount(0)
    await page.goto('/administracao/usuarios')
    await expect(titulo(page, 'Acesso negado')).toBeVisible()
    // Sem menu lateral nem módulo "Administração" para quem não gerencia usuários.
    await expect(page.getByRole('complementary')).toHaveCount(0)
    await expect(page.locator('header')).not.toContainText('Administração')
  })
})

test.describe('desktop: Ajudante de operador e dados pessoais', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'só no desktop'))

  test('Supervisor cadastra Ajudante; ele consulta a Laminação como o Operador e é promovido a Operador', async ({ page, browser }) => {
    await entrar(page, 'supervisor', SENHA!)
    await expect(titulo(page, 'Mural')).toBeVisible()
    const usuario = nomeNovo('e2e-aj')
    const temporaria = await cadastrar(page, usuario, 'Ajudante de operador')
    await expect(page.getByText('Pessoa Fictícia ' + usuario).first()).toBeVisible()
    await expect(page.getByText(NASCIMENTO.split('-').reverse().join('/'))).toBeVisible()

    // O Ajudante troca a senha, vê a Laminação, consulta perfis pela API e não vê a Administração.
    const ajudante = await novaPagina(browser, page)
    await trocarSenhaTemporaria(ajudante, usuario, temporaria)
    const modulos = ajudante.getByRole('list', { name: 'Módulos' })
    await expect(modulos.getByRole('link', { name: 'Laminação' })).toBeVisible()
    await expect(modulos.getByRole('link', { name: 'Administração' })).toHaveCount(0)
    expect((await ajudante.request.get('/api/perfis')).status()).toBe(200)
    expect((await ajudante.request.get('/api/usuarios')).status()).toBe(403)
    await ajudante.goto('/administracao/usuarios')
    await expect(titulo(ajudante, 'Acesso negado')).toBeVisible()

    // Alterar telefone e apelido não encerra a sessão do Ajudante.
    await page.goto('/administracao/usuarios')
    await page.getByRole('link', { name: usuario }).click()
    const secao = page.getByRole('region', { name: 'Dados pessoais' })
    await secao.getByLabel('Apelido (opcional)').fill('Fictício')
    await secao.getByLabel('Telefone (opcional)').fill('(11) 91234-5678')
    await secao.getByRole('button', { name: 'Salvar dados pessoais' }).click()
    await expect(page.getByText(`Dados pessoais de ${usuario} salvos.`)).toBeVisible()
    await expect(page.locator('dl').getByText('(11) 91234-5678')).toBeVisible()
    await ajudante.goto('/laminacao/perfis')
    await expect(titulo(ajudante, 'Perfis')).toBeVisible()

    // Promoção a Operador pelo Supervisor: a sessão antiga do Ajudante cai.
    await page.getByLabel('Novo perfil').selectOption('Operador')
    await page.getByRole('button', { name: 'Trocar perfil' }).click()
    await expect(page.getByText(`Perfil de ${usuario} alterado para Operador.`)).toBeVisible()
    const historico = page.getByRole('region', { name: 'Histórico' })
    await expect(historico.getByRole('listitem').first()).toContainText('Perfil: Ajudante de operador → Operador')
    await expect(historico).toContainText('Dados pessoais alterados: apelido, telefone')
    expect((await ajudante.request.get('/api/auth/eu')).status()).toBe(401)
    await ajudante.reload()
    await expect(titulo(ajudante, 'Entrar')).toBeVisible()
    await ajudante.context().close()
  })

  test('cadastro recusa dados inválidos no campo e conta sem dados pessoais mostra "Não informado"', async ({ page }) => {
    await entrar(page, 'admin', SENHA!)
    await expect(titulo(page, 'Mural')).toBeVisible()
    await page.goto('/administracao/usuarios/novo')
    await page.getByRole('button', { name: 'Cadastrar usuário' }).click()
    await expect(page.getByLabel('Nome completo')).toBeFocused()
    await expect(page.getByText('Informe a data de nascimento.')).toBeVisible()

    // Data digitada pela metade (sem o ano): avisada, não descartada em silêncio.
    await page.getByLabel('Nome completo').fill('Pessoa Fictícia')
    await page.getByLabel('Data de nascimento').click()
    await page.keyboard.type('0305')
    await page.getByRole('button', { name: 'Cadastrar usuário' }).click()
    await expect(page.getByText('Data de nascimento incompleta: informe dia, mês e ano.')).toBeVisible()
    await expect(page.getByLabel('Data de nascimento')).toBeFocused()

    await page.getByLabel('Data de nascimento').fill(NASCIMENTO)
    await page.getByLabel('Telefone (opcional)').fill('1234')
    await page.getByLabel('Nome de usuário').fill(nomeNovo('e2e-inv'))
    await page.getByLabel('Perfil').selectOption('Operador')
    await page.getByLabel('Senha temporária').fill(senhaAleatoria())
    await page.getByRole('button', { name: 'Cadastrar usuário' }).click()
    await expect(page.getByText('Informe o telefone com DDD', { exact: false })).toBeVisible()
    await expect(page.getByLabel('Telefone (opcional)')).toBeFocused()

    // As contas fictícias de desenvolvimento foram criadas sem dados pessoais, como as contas anteriores.
    await page.goto('/administracao/usuarios')
    const linha = page.getByRole('row').filter({ has: page.getByRole('link', { name: 'operador', exact: true }) })
    await expect(linha).toContainText('Não informado')
    await linha.getByRole('link', { name: 'operador', exact: true }).click()
    await expect(page.locator('dl').getByText('Não informado')).toHaveCount(5)
  })
})

test.describe('celular', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'celular', 'só no celular'))

  test('Administração → Usuários pelo painel do menu, lista sem rolagem lateral e confirmação legível', async ({ page }) => {
    await entrar(page, 'supervisor', SENHA!)
    await expect(titulo(page, 'Mural')).toBeVisible()
    const usuario = nomeNovo('e2e-cel')
    await cadastrar(page, usuario, 'Operador')

    await page.getByRole('button', { name: 'Abrir menu' }).click()
    const painel = page.getByRole('dialog', { name: /^Navegação/ })
    await painel.getByRole('navigation', { name: 'Funções da Administração' }).getByRole('link', { name: 'Usuários' }).click()
    await expect(titulo(page, 'Usuários')).toBeVisible()
    await expect(page.getByRole('link', { name: usuario })).toBeVisible()
    await semRolagemLateral(page)

    await page.getByRole('link', { name: usuario }).click()
    await page.getByRole('button', { name: 'Inativar' }).click()
    const dialogo = page.getByRole('dialog', { name: `Inativar ${usuario}?` })
    await expect(dialogo.getByRole('button', { name: 'Cancelar' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(dialogo).toBeHidden()
    await expect(page.getByRole('button', { name: 'Inativar' })).toBeFocused()
  })

  test('texto ampliado a 200 % em 320 px: lista, cadastro e detalhe de usuário sem nada fora da tela', async ({ page }) => {
    // A lista tem a etiqueta "Troca de senha pendente" (conta recém-cadastrada); o detalhe, a lista de dados.
    await page.setViewportSize({ width: 320, height: 640 })
    await entrar(page, 'supervisor', SENHA!)
    await expect(titulo(page, 'Mural')).toBeVisible()
    const usuario = nomeNovo('e2e-amp')
    await cadastrar(page, usuario, 'Operador')
    const detalhe = new URL(page.url()).pathname
    const cdp = await page.context().newCDPSession(page)
    const paginas: [string, (p: Page) => Locator][] = [
      ['/administracao/usuarios', (p) => p.getByRole('link', { name: usuario, exact: true })],
      ['/administracao/usuarios/novo', (p) => p.getByLabel('Senha temporária')],
      [detalhe, (p) => p.getByLabel('Novo perfil')],
    ]
    try {
      for (const metodo of METODOS) {
        for (const [caminho, pronto] of paginas) {
          await abrirComTextoAmpliado(page, cdp, metodo, caminho, pronto)
          expect(await foraDaTela(page), `${metodo}: ${caminho}`).toEqual([])
        }
      }
    } finally {
      await textoNormal(cdp)
    }
  })
})
