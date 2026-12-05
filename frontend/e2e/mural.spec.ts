import { randomBytes } from 'node:crypto'
import { deflateSync } from 'node:zlib'
import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test'
import { senhaDasContasDeTeste } from './credenciais'
import { semRolagemLateral } from './rolagem'
import { METODOS, abrirComTextoAmpliado, foraDaTela, palavrasPartidas, textoNormal } from './texto-ampliado'

// Mural, imagem do perfil e informativos com o backend REAL (ambiente efêmero). Contas fictícias; tudo o que um teste
// muda (imagem, aniversariantes de hoje, informativo publicado) é desfeito no fim, para não afetar as outras specs.
const SENHA = senhaDasContasDeTeste()

test.beforeEach(() => {
  test.skip(!SENHA, 'Execute pelo ambiente efêmero (e2e/integracao-efemera.ps1), que define POLYLINE_E2E_SENHA.')
})

const titulo = (pagina: Page, nome: string) => pagina.getByRole('heading', { level: 1, name: nome })
const sufixo = () => randomBytes(3).toString('hex')

/** Data de hoje no fuso da empresa (o mesmo do servidor), como AAAA-MM-DD. */
const hojeNaEmpresa = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())

async function entrar(pagina: Page, usuario: string) {
  await pagina.goto('/')
  await pagina.getByLabel('Usuário').fill(usuario)
  await pagina.getByLabel('Senha', { exact: true }).fill(SENHA!)
  await pagina.getByRole('button', { name: 'Entrar' }).click()
}

/** Sessão de API (cookies próprios, fora da página) com o token CSRF em dia. */
async function sessaoDeApi(api: APIRequestContext, usuario: string) {
  const csrf = (await (await api.get('/api/auth/csrf')).json()) as { token: string }
  const login = await api.post('/api/auth/login', { data: { usuario, senha: SENHA }, headers: { 'X-XSRF-TOKEN': csrf.token } })
  expect(login.status()).toBe(200)
  const token = async () => (await api.storageState()).cookies.find((c) => c.name === 'XSRF-TOKEN')!.value
  return {
    get: async (url: string) => (await api.get(url)).json(),
    enviar: async (metodo: 'POST' | 'PUT' | 'DELETE', url: string, data?: unknown) => {
      const r = await api.fetch(url, { method: metodo, data, headers: { 'X-XSRF-TOKEN': await token() } })
      expect(r.ok(), `${metodo} ${url}: ${r.status()}`).toBe(true)
      return r.status() === 204 ? null : r.json()
    },
  }
}

const comunicados = (p: Page) => p.getByRole('dialog', { name: 'Comunicados' })
const slideAtual = (p: Page) => comunicados(p).getByRole('group')
type Api = Awaited<ReturnType<typeof sessaoDeApi>>

/** Contas fictícias (Operador) com aniversário hoje; devolve os ids, para inativar no fim. */
async function aniversariantesDeHoje(admin: Api, nomes: string[], senhaTemporaria = 'E2e-' + randomBytes(12).toString('base64url')) {
  const contas: { id: number; usuario: string }[] = []
  for (const nome of nomes) {
    const usuario = `aniv-${sufixo()}`
    const criada = (await admin.enviar('POST', '/api/usuarios', {
      usuario,
      perfil: 'Operador',
      senhaTemporaria,
      nomeCompleto: nome,
      apelido: '',
      dataNascimento: '1990' + hojeNaEmpresa().slice(4),
      email: '',
      telefone: '',
    })) as { id: number }
    contas.push({ id: criada.id, usuario })
  }
  return contas
}

async function inativar(admin: Api, contas: { id: number }[]) {
  for (const { id } of contas) {
    const detalhe = (await admin.get(`/api/usuarios/${id}`)) as { versao: number }
    await admin.enviar('PUT', `/api/usuarios/${id}/situacao`, { situacao: 'Inativo', versao: detalhe.versao })
  }
}

/** Informativo vigente só hoje, já publicado. */
async function publicarHoje(gestor: Api, titulo: string, texto: string) {
  const hoje = hojeNaEmpresa()
  const criado = (await gestor.enviar('POST', '/api/informativos', { titulo, texto, inicio: hoje, termino: hoje, ordem: 1, descricaoDaImagem: null })) as {
    id: number
    versao: number
  }
  await gestor.enviar('PUT', `/api/informativos/${criado.id}/publicacao`, { publicado: true, versao: criado.versao })
  return criado.id
}

async function retirar(gestor: Api, id: number) {
  const atual = (await gestor.get(`/api/informativos/${id}`)) as { publicado: boolean; versao: number }
  if (atual.publicado) await gestor.enviar('PUT', `/api/informativos/${id}/publicacao`, { publicado: false, versao: atual.versao })
}

/** PNG RGB sólido gerado na hora (sem arquivo de terceiros). */
function png(lado: number, [r, g, b]: [number, number, number]) {
  const crc = (dados: Buffer) => {
    let c = ~0
    for (const byte of dados) {
      c ^= byte
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
    }
    return ~c >>> 0
  }
  const bloco = (tipo: string, dados: Buffer) => {
    const t = Buffer.concat([Buffer.from(tipo, 'ascii'), dados])
    const tamanho = Buffer.alloc(4)
    tamanho.writeUInt32BE(dados.length)
    const soma = Buffer.alloc(4)
    soma.writeUInt32BE(crc(t))
    return Buffer.concat([tamanho, t, soma])
  }
  const cabecalho = Buffer.alloc(13)
  cabecalho.writeUInt32BE(lado, 0)
  cabecalho.writeUInt32BE(lado, 4)
  cabecalho[8] = 8
  cabecalho[9] = 2
  const linha = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: lado }, () => [r, g, b]).flat())])
  const pixels = Buffer.concat(Array.from({ length: lado }, () => linha))
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloco('IHDR', cabecalho),
    bloco('IDAT', deflateSync(pixels)),
    bloco('IEND', Buffer.alloc(0)),
  ])
}

test('imagem do perfil: avatar, foto, troca e remoção pelo menu da conta, sem perder a sessão', async ({ page, request }) => {
  const supervisor = await sessaoDeApi(request, 'supervisor')
  try {
    await entrar(page, 'supervisor')
    await expect(titulo(page, 'Mural')).toBeVisible()
    await page.getByRole('button', { name: 'Conta de supervisor' }).click()
    await page.getByRole('link', { name: 'Imagem do perfil' }).click()
    await expect(titulo(page, 'Imagem do perfil')).toBeVisible()
    // Sem rolagem lateral (a grade de avatares já passou da tela no celular).
    await semRolagemLateral(page)

    // Escolha ainda não aplicada: dita em texto ao lado do botão.
    await page.getByRole('radio', { name: 'Forro em réguas' }).check()
    await expect(page.getByRole('status').filter({ hasText: '“Forro em réguas” ainda não está em uso.' })).toBeVisible()
    await page.getByRole('radio', { name: 'Bobina' }).check()
    await page.getByRole('button', { name: 'Usar este avatar' }).click()
    await expect(page.getByText('Avatar escolhido.')).toBeVisible()
    await expect(page.getByRole('radio', { name: 'Bobina' })).toBeChecked()
    await expect(page.getByRole('radio', { name: 'Bobina' })).toHaveAccessibleDescription('Em uso')
    await expect(page.getByText('Em uso', { exact: true })).toBeVisible()
    expect(((await supervisor.get('/api/auth/eu')) as { imagem: { avatar?: string } }).imagem.avatar).toBe('avatar-02')

    // Arquivo que não é imagem: recusado no campo, sem envio.
    await page.getByLabel('Foto (JPEG ou PNG)').setInputFiles({ name: 'notas.txt', mimeType: 'text/plain', buffer: Buffer.from('texto') })
    await page.getByRole('button', { name: 'Enviar foto' }).click()
    await expect(page.getByText('Escolha uma imagem em JPEG ou PNG.')).toBeVisible()

    await page.getByLabel('Foto (JPEG ou PNG)').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: png(300, [40, 90, 160]) })
    await page.getByRole('button', { name: 'Enviar foto' }).click()
    await expect(page.getByText('Foto enviada.')).toBeVisible()
    // TJU6: depois da foto nenhum avatar fica marcado nem "Em uso".
    for (const radio of await page.getByRole('radio').all()) await expect(radio).not.toBeChecked()
    await expect(page.getByText('Em uso', { exact: true })).toHaveCount(0)
    const comFoto = (await supervisor.get('/api/auth/eu')) as { imagem: { tipo: string; url?: string } }
    expect(comFoto.imagem.tipo).toBe('foto')
    // A foto é servida pela aplicação a quem tem sessão.
    expect((await page.request.get(comFoto.imagem.url!)).headers()['content-type']).toBe('image/jpeg')

    await page.getByRole('button', { name: 'Remover imagem' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Remover imagem' }).click()
    await expect(page.getByText('Imagem removida.')).toBeVisible()
    await expect(page.getByText('Sua conta voltou à imagem padrão.')).toBeVisible() // TJU7
    expect((await page.request.get(comFoto.imagem.url!)).status()).toBe(404)

    // A sessão continua: navegação normal depois das trocas.
    await page.goto('/administracao/usuarios')
    await expect(titulo(page, 'Usuários')).toBeVisible()
  } finally {
    await supervisor.enviar('DELETE', '/api/conta/imagem')
  }
})

test('comunicados depois do login: aniversariantes de hoje e informativo num carrossel de 5 s, com pausa, navegação e fechar; atualizar ou navegar não reabre', async ({ page, request }, info) => {
  test.skip(hojeNaEmpresa().endsWith('-02-29'), 'Em 29/02 o teste dependeria de outro ano bissexto.')
  const admin = await sessaoDeApi(request, 'admin')
  const marca = sufixo()
  const contas = await aniversariantesDeHoje(admin, [`Zuleica Fictícia ${marca}`, `Ana Fictícia ${marca}`])
  const id = await publicarHoje(admin, `Parada programada ${marca}`, 'Linha 2 parada para manutenção.')
  // Uma conta por projeto: cada login é uma apresentação.
  const quemVe = info.project.name === 'desktop' ? 'operador' : 'ajudante'
  try {
    // Relógio controlado: o tempo corre, e fastForward adianta os 5 s de uma vez.
    await page.clock.install()
    await entrar(page, quemVe)
    const modal = comunicados(page)
    const slide = slideAtual(page)
    await expect(modal).toBeVisible()
    await expect(modal.getByRole('heading', { level: 2, name: 'Comunicados' })).toBeFocused()
    await page.mouse.move(1, 1) // fora da modal (o mouse sobre o carrossel pausa)
    // Sobre tudo e com o fundo travado: o conteúdo atrás não rola.
    expect(await page.locator('#conteudo').evaluate((m) => getComputedStyle(m).overflowY)).toBe('hidden')

    // 1º slide: todas as pessoas de hoje juntas, em ordem, só com nome e imagem.
    await expect(slide).toHaveAccessibleName('1 de 2')
    await expect(slide.getByRole('heading', { level: 3 })).toHaveText('Aniversariantes de hoje')
    const pessoas = (await slide.getByRole('listitem').allInnerTexts()).filter((t) => t.includes(marca))
    expect(pessoas).toHaveLength(2)
    expect(pessoas[0]).toContain('Ana Fictícia')
    expect(pessoas.join(' ')).not.toContain('1990')

    await page.clock.fastForward(5000)
    await expect(slide).toHaveAccessibleName('2 de 2')
    await expect(slide.getByRole('heading', { level: 3 })).toHaveText(`Parada programada ${marca}`)

    // Teclado: Tab passa por Fechar e Pausar (que não pausa) e entra em "Comunicado anterior": pausa até Retomar.
    await page.keyboard.press('Tab')
    await expect(modal.getByRole('button', { name: 'Fechar comunicados' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(modal.getByRole('button', { name: 'Pausar' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(modal.getByRole('button', { name: 'Comunicado anterior' })).toBeFocused()
    await expect(modal.getByRole('button', { name: 'Retomar' })).toBeVisible()
    await page.clock.fastForward(15000)
    await expect(slide).toHaveAccessibleName('2 de 2')

    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Enter')
    const pausar = modal.getByRole('button', { name: 'Pausar' })
    await expect(pausar).toBeFocused()
    await page.clock.fastForward(5000)
    await expect(slide).toHaveAccessibleName('1 de 2') // depois do último, o primeiro; a modal continua aberta
    await expect(pausar).toBeFocused() // o avanço não move o foco

    // Navegação manual pausa até Retomar.
    await modal.getByRole('button', { name: 'Próximo comunicado' }).click()
    await page.mouse.move(1, 1)
    await expect(slide).toHaveAccessibleName('2 de 2')
    await page.clock.fastForward(15000)
    await expect(slide).toHaveAccessibleName('2 de 2')
    await expect(modal.getByRole('button', { name: 'Retomar' })).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(modal).toBeHidden()
    await expect(titulo(page, 'Mural')).toBeFocused()
    expect(await page.locator('#conteudo').evaluate((m) => getComputedStyle(m).overflowY)).toBe('auto')

    // A lista do mês continua no mural: mesmo dia, ordem alfabética, "Hoje" e só dia/mês.
    const lista = page.getByRole('complementary')
    const nomes = (await lista.getByRole('listitem').allInnerTexts()).filter((t) => t.includes(marca))
    expect(nomes).toHaveLength(2)
    expect(nomes[0]).toContain('Ana Fictícia')
    expect(nomes[0]).toContain('Hoje')
    expect(nomes.join(' ')).not.toContain('1990')

    // Atualizar a página e navegar entre módulos não são login novo.
    await page.reload()
    await expect(titulo(page, 'Mural')).toBeVisible()
    await page.goto('/laminacao/perfis')
    await page.getByRole('link', { name: 'Polyline, mural' }).click()
    await expect(titulo(page, 'Mural')).toBeVisible()
    await expect(modal).toBeHidden()

    // O mural reabre; o foco volta ao botão.
    const ver = page.getByRole('button', { name: 'Ver comunicados' })
    await ver.click()
    await expect(slide).toHaveAccessibleName('1 de 2')
    await modal.getByRole('button', { name: 'Fechar comunicados' }).click()
    await expect(modal).toBeHidden()
    await expect(ver).toBeFocused()
  } finally {
    await retirar(admin, id)
    await inativar(admin, contas)
  }
})

test('comunicados: com a troca obrigatória de senha, a modal só abre depois da troca', async ({ page, request }) => {
  test.skip(test.info().project.name !== 'desktop', 'só no desktop')
  test.skip(hojeNaEmpresa().endsWith('-02-29'), 'Em 29/02 o teste dependeria de outro ano bissexto.')
  const admin = await sessaoDeApi(request, 'admin')
  const marca = sufixo()
  const temporaria = 'E2e-' + randomBytes(12).toString('base64url')
  const contas = await aniversariantesDeHoje(admin, [`Primeiro Acesso ${marca}`], temporaria)
  try {
    await page.goto('/')
    await page.getByLabel('Usuário').fill(contas[0]!.usuario)
    await page.getByLabel('Senha', { exact: true }).fill(temporaria)
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(titulo(page, 'Troque sua senha')).toBeVisible()
    await expect(page.locator('dialog[open]')).toHaveCount(0)

    const nova = 'E2e-' + randomBytes(12).toString('base64url')
    await page.getByLabel('Senha temporária').fill(temporaria)
    await page.getByLabel('Nova senha', { exact: true }).fill(nova)
    await page.getByLabel('Confirme a nova senha').fill(nova)
    await page.getByRole('button', { name: 'Trocar senha' }).click()
    await expect(comunicados(page)).toBeVisible()
    await expect(slideAtual(page).getByText(`Primeiro Acesso ${marca}`)).toBeVisible()
  } finally {
    await inativar(admin, contas)
  }
})

test('informativos: gerente cadastra e publica; operador lê no mural; retirar tira do mural', async ({ page, browser, request }) => {
  const gerente = await sessaoDeApi(request, 'gerente')
  const nome = `Parada programada ${sufixo()}`
  let id: string | undefined
  try {
    await entrar(page, 'gerente')
    await expect(titulo(page, 'Mural')).toBeVisible()
    await page.goto('/administracao/informativos')
    await expect(titulo(page, 'Informativos')).toBeVisible()
    await page.getByRole('link', { name: 'Novo informativo' }).click()
    await page.getByLabel('Título').fill(nome)
    await page.getByLabel('Texto').fill('Linha 2 parada para manutenção.\nRetorno às 14h.')
    const hoje = hojeNaEmpresa()
    await page.getByLabel('Início').fill(hoje)
    await page.getByLabel('Término').fill(hoje)
    await page.getByLabel('Ordem').fill('1')
    await page.getByRole('button', { name: 'Salvar rascunho' }).click()
    await expect(titulo(page, nome)).toBeVisible()
    id = page.url().split('/').pop()

    const operador = await browser.newPage()
    await entrar(operador, 'operador')
    await expect(titulo(operador, 'Mural')).toBeVisible()
    await expect(operador.getByRole('heading', { level: 3, name: nome })).toHaveCount(0) // rascunho

    await page.getByRole('button', { name: 'Publicar' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Publicar' }).click()
    await expect(page.getByRole('button', { name: 'Retirar do mural' })).toBeVisible()

    await operador.reload()
    const carrossel = operador.getByRole('region', { name: 'Informativos' })
    await expect(carrossel.getByRole('heading', { level: 3, name: nome })).toBeVisible()

    await page.getByRole('button', { name: 'Retirar do mural' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Retirar do mural' }).click()
    await expect(page.getByRole('button', { name: 'Publicar' })).toBeVisible()
    await operador.reload()
    await expect(operador.getByRole('heading', { level: 3, name: nome })).toHaveCount(0)
    await operador.close()
  } finally {
    if (id) {
      const atual = (await gerente.get(`/api/informativos/${id}`)) as { publicado: boolean; versao: number }
      if (atual.publicado) await gerente.enviar('PUT', `/api/informativos/${id}/publicacao`, { publicado: false, versao: atual.versao })
    }
  }
})

test('informativos: Admin, Gerente e Supervisor administram; Operador e Ajudante não (API direta, menu e página)', async ({ page, request }) => {
  const hoje = hojeNaEmpresa()
  for (const [conta, administra] of [['admin', true], ['gerente', true], ['supervisor', true], ['operador', false], ['ajudante', false]] as const) {
    await sessaoDeApi(request, conta)
    const token = (await request.storageState()).cookies.find((c) => c.name === 'XSRF-TOKEN')!.value
    expect((await request.get('/api/informativos')).status(), `${conta}: lista`).toBe(administra ? 200 : 403)
    const criar = await request.post('/api/informativos', {
      data: { titulo: `Rascunho de ${conta} ${sufixo()}`, texto: 'Teste de permissão.', inicio: hoje, termino: hoje, ordem: 999, descricaoDaImagem: null },
      headers: { 'X-XSRF-TOKEN': token },
    })
    expect(criar.status(), `${conta}: cadastro`).toBe(administra ? 201 : 403)
  }
  // Interface do Supervisor: a função aparece e abre.
  await entrar(page, 'supervisor')
  await expect(titulo(page, 'Mural')).toBeVisible()
  await page.goto('/administracao/informativos')
  await expect(titulo(page, 'Informativos')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Novo informativo' })).toBeVisible()
})

test.describe('celular: texto ampliado a 200 % em 320 px', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'celular', 'só no celular'))

  test('informativos (lista, cadastro, detalhe) e mural sem nada fora da tela; título sem palavra partida no meio', async ({ page, request }) => {
    const gerente = await sessaoDeApi(request, 'gerente')
    const hoje = hojeNaEmpresa()
    const nome = 'Parada programada da linha 2'
    const criado = (await gerente.enviar('POST', '/api/informativos', {
      titulo: nome,
      texto: 'Linha 2 parada para manutenção preventiva.',
      inicio: hoje,
      termino: hoje,
      ordem: 1,
      descricaoDaImagem: null,
    })) as { id: number; versao: number }
    await gerente.enviar('PUT', `/api/informativos/${criado.id}/publicacao`, { publicado: true, versao: criado.versao })
    const cdp = await page.context().newCDPSession(page)
    try {
      await page.setViewportSize({ width: 320, height: 640 })
      await entrar(page, 'gerente')
      // O informativo publicado abre os comunicados depois do login: fecha e segue.
      await expect(comunicados(page)).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(titulo(page, 'Mural')).toBeFocused()
      const tituloNoMural = (p: Page) => p.getByRole('region', { name: 'Informativos' }).getByRole('heading', { level: 3, name: nome })
      const paginas: [string, (p: Page) => Locator][] = [
        ['/administracao/informativos', (p) => p.getByRole('link', { name: nome })],
        ['/administracao/informativos/novo', (p) => p.getByLabel('Descrição da imagem (opcional)')],
        [`/administracao/informativos/${criado.id}`, (p) => p.getByRole('button', { name: 'Retirar do mural' })],
        ['/', tituloNoMural],
      ]
      for (const metodo of METODOS) {
        for (const [caminho, pronto] of paginas) {
          await abrirComTextoAmpliado(page, cdp, metodo, caminho, pronto)
          expect(await foraDaTela(page), `${metodo}: ${caminho}`).toEqual([])
        }
        expect(await palavrasPartidas(tituloNoMural(page)), metodo).toEqual([])
      }
    } finally {
      await textoNormal(cdp)
      const atual = (await gerente.get(`/api/informativos/${criado.id}`)) as { publicado: boolean; versao: number }
      if (atual.publicado) await gerente.enviar('PUT', `/api/informativos/${criado.id}/publicacao`, { publicado: false, versao: atual.versao })
    }
  })

  test('modal de comunicados com muitos nomes e informativo longo: título no topo, controles à vista, só o comunicado rola', async ({ page, request }) => {
    test.skip(hojeNaEmpresa().endsWith('-02-29'), 'Em 29/02 o teste dependeria de outro ano bissexto.')
    const admin = await sessaoDeApi(request, 'admin')
    const marca = sufixo()
    const nomes = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elisa', 'Fábio', 'Gilda', 'Heitor'].map((n) => `${n} Fictícia ${marca}`)
    const contas = await aniversariantesDeHoje(admin, nomes)
    const paragrafo = 'Linha 2 parada para manutenção preventiva. Retorno previsto às 14h, com conferência da bobina e da cola.'
    const id = await publicarHoje(admin, `Parada programada ${marca}`, Array.from({ length: 8 }, () => paragrafo).join('\n'))
    const cdp = await page.context().newCDPSession(page)
    const modal = comunicados(page)
    const conferir = async () => {
      await expect(modal).toBeVisible()
      const tituloDaModal = modal.getByRole('heading', { level: 2, name: 'Comunicados' })
      await expect(tituloDaModal).toBeFocused()
      await expect(tituloDaModal).toBeInViewport()
      await expect(modal.getByRole('button', { name: 'Retomar' })).toBeVisible() // movimento reduzido: começa pausado
      // Fechar e controles sempre à vista; só o comunicado rola, e começa no topo; nada passa da tela.
      for (const nome of ['Fechar comunicados', /^(Pausar|Retomar)$/, 'Comunicado anterior', 'Próximo comunicado']) {
        await expect(modal.getByRole('button', { name: nome })).toBeInViewport({ ratio: 1 })
      }
      const corpo = modal.locator('[aria-live]')
      expect(await corpo.evaluate((c) => c.scrollHeight > c.clientHeight)).toBe(true)
      expect(await corpo.evaluate((c) => c.scrollTop)).toBe(0)
      expect(await modal.evaluate((d) => d.scrollHeight <= d.clientHeight && d.scrollWidth <= d.clientWidth)).toBe(true)
      await expect(modal.getByText(nomes[0]!)).toHaveCount(1)
      await expect(slideAtual(page).getByRole('listitem').first()).toBeInViewport()
      expect(await foraDaTela(page)).toEqual([])
      expect(await palavrasPartidas(tituloDaModal)).toEqual([])
      await page.keyboard.press('Tab')
      await expect(modal.getByRole('button', { name: 'Fechar comunicados' })).toBeFocused()
      // O informativo longo também rola por dentro, do topo.
      await modal.getByRole('button', { name: 'Próximo comunicado' }).click()
      await expect(slideAtual(page).getByRole('heading', { level: 3 })).toHaveText(`Parada programada ${marca}`)
      expect(await corpo.evaluate((c) => c.scrollHeight > c.clientHeight && c.scrollTop === 0)).toBe(true)
      expect(await foraDaTela(page)).toEqual([])
    }
    try {
      await page.setViewportSize({ width: 320, height: 560 })
      // Movimento reduzido: começa pausado, e as medidas não correm contra o avanço de 5 s.
      await page.emulateMedia({ reducedMotion: 'reduce' })
      // Fonte do navegador: a modal abre sozinha depois do login.
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 13 } })
      await entrar(page, 'admin')
      await conferir()
      await page.keyboard.press('Escape')
      await expect(modal).toBeHidden()
      await expect(titulo(page, 'Mural')).toBeFocused()
      // Raiz a 200 %: reaberta pelo botão do mural; o foco volta a ele.
      const reabrir = page.getByRole('button', { name: 'Ver comunicados' })
      await abrirComTextoAmpliado(page, cdp, 'raiz', '/', () => reabrir)
      await reabrir.click()
      await conferir()
      await modal.getByRole('button', { name: 'Fechar comunicados' }).press('Enter')
      await expect(modal).toBeHidden()
      await expect(reabrir).toBeFocused()
    } finally {
      await textoNormal(cdp)
      await retirar(admin, id)
      await inativar(admin, contas)
    }
  })
})
