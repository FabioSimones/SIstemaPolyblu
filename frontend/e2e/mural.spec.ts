import { randomBytes } from 'node:crypto'
import { deflateSync } from 'node:zlib'
import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test'
import { senhaDasContasDeTeste } from './credenciais'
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
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)

    await page.getByRole('radio', { name: 'Bobina' }).check()
    await page.getByRole('button', { name: 'Usar este avatar' }).click()
    await expect(page.getByText('Avatar escolhido.')).toBeVisible()
    expect(((await supervisor.get('/api/auth/eu')) as { imagem: { avatar?: string } }).imagem.avatar).toBe('avatar-02')

    // Arquivo que não é imagem: recusado no campo, sem envio.
    await page.getByLabel('Foto (JPEG ou PNG)').setInputFiles({ name: 'notas.txt', mimeType: 'text/plain', buffer: Buffer.from('texto') })
    await page.getByRole('button', { name: 'Enviar foto' }).click()
    await expect(page.getByText('Escolha uma imagem em JPEG ou PNG.')).toBeVisible()

    await page.getByLabel('Foto (JPEG ou PNG)').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: png(300, [40, 90, 160]) })
    await page.getByRole('button', { name: 'Enviar foto' }).click()
    await expect(page.getByText('Foto enviada.')).toBeVisible()
    const comFoto = (await supervisor.get('/api/auth/eu')) as { imagem: { tipo: string; url?: string } }
    expect(comFoto.imagem.tipo).toBe('foto')
    // A foto é servida pela aplicação a quem tem sessão.
    expect((await page.request.get(comFoto.imagem.url!)).headers()['content-type']).toBe('image/jpeg')

    await page.getByRole('button', { name: 'Remover imagem' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Remover imagem' }).click()
    await expect(page.getByText('Imagem removida.')).toBeVisible()
    expect((await page.request.get(comFoto.imagem.url!)).status()).toBe(404)

    // A sessão continua: navegação normal depois das trocas.
    await page.goto('/administracao/usuarios')
    await expect(titulo(page, 'Usuários')).toBeVisible()
  } finally {
    await supervisor.enviar('DELETE', '/api/conta/imagem')
  }
})

test('mural: aniversariantes do mês em ordem e modal de hoje uma vez, reaberta pelo mural', async ({ page, request }, info) => {
  const hoje = hojeNaEmpresa()
  test.skip(hoje.endsWith('-02-29'), 'Em 29/02 o teste dependeria de outro ano bissexto.')
  const admin = await sessaoDeApi(request, 'admin')
  const marca = sufixo()
  const contas: number[] = []
  const nascimento = '1990' + hoje.slice(4)
  for (const nome of [`Zuleica Fictícia ${marca}`, `Ana Fictícia ${marca}`]) {
    const criada = (await admin.enviar('POST', '/api/usuarios', {
      usuario: `aniv-${sufixo()}`,
      perfil: 'Operador',
      senhaTemporaria: 'E2e-' + randomBytes(12).toString('base64url'),
      nomeCompleto: nome,
      apelido: '',
      dataNascimento: nascimento,
      email: '',
      telefone: '',
    })) as { id: number }
    contas.push(criada.id)
  }
  // Quem vê: uma conta por projeto (a modal aparece uma vez por dia para cada usuário).
  const quemVe = info.project.name === 'desktop' ? 'operador' : 'ajudante'
  try {
    await entrar(page, quemVe)
    const modal = page.getByRole('dialog', { name: 'Aniversariantes de hoje' })
    await expect(modal).toBeVisible()
    await expect(modal.getByText(`Ana Fictícia ${marca}`)).toBeVisible()
    await expect(modal.getByText(`Zuleica Fictícia ${marca}`)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(modal).toBeHidden()

    // Na lista do mês: mesmo dia, ordem alfabética, destaque de hoje e só dia/mês.
    const lista = page.getByRole('complementary')
    const nomes = (await lista.getByRole('listitem').allInnerTexts()).filter((t) => t.includes(marca))
    expect(nomes).toHaveLength(2)
    expect(nomes[0]).toContain('Ana Fictícia')
    expect(nomes[1]).toContain('Zuleica Fictícia')
    expect(nomes[0]).toContain('Hoje')
    expect(nomes.join(' ')).not.toContain('1990')

    // Atualizar a página ou entrar de novo não repete a modal; o botão do mural a reabre.
    await page.reload()
    await expect(titulo(page, 'Mural')).toBeVisible()
    await expect(modal).toBeHidden()
    await page.getByRole('button', { name: 'Ver aniversariantes de hoje' }).click()
    await expect(modal).toBeVisible()
    await modal.getByRole('button', { name: 'Fechar' }).click()
    await expect(page.getByRole('button', { name: 'Ver aniversariantes de hoje' })).toBeFocused()
  } finally {
    for (const id of contas) {
      const detalhe = (await admin.get(`/api/usuarios/${id}`)) as { versao: number }
      await admin.enviar('PUT', `/api/usuarios/${id}/situacao`, { situacao: 'Inativo', versao: detalhe.versao })
    }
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

test('informativos: supervisor não administra (menu, página e API)', async ({ page, request }) => {
  await sessaoDeApi(request, 'supervisor')
  expect((await request.get('/api/informativos')).status()).toBe(403)
  await entrar(page, 'supervisor')
  await expect(titulo(page, 'Mural')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Informativos' })).toHaveCount(0)
  await page.goto('/administracao/informativos')
  await expect(titulo(page, 'Acesso negado')).toBeVisible()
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
      await expect(titulo(page, 'Mural')).toBeVisible()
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

  test('modal de aniversariantes com vários nomes: começa no topo, foco no título, Tab chega a Fechar', async ({ page, request }) => {
    const hoje = hojeNaEmpresa()
    test.skip(hoje.endsWith('-02-29'), 'Em 29/02 o teste dependeria de outro ano bissexto.')
    const admin = await sessaoDeApi(request, 'admin')
    const marca = sufixo()
    const contas: number[] = []
    for (const nome of ['Ana', 'Bruno', 'Carla', 'Diego', 'Elisa']) {
      const criada = (await admin.enviar('POST', '/api/usuarios', {
        usuario: `aniv-${sufixo()}`,
        perfil: 'Operador',
        senhaTemporaria: 'E2e-' + randomBytes(12).toString('base64url'),
        nomeCompleto: `${nome} Fictícia ${marca}`,
        apelido: '',
        dataNascimento: '1990' + hoje.slice(4),
        email: '',
        telefone: '',
      })) as { id: number }
      contas.push(criada.id)
    }
    const cdp = await page.context().newCDPSession(page)
    const modal = page.getByRole('dialog', { name: 'Aniversariantes de hoje' })
    const conferirInicio = async () => {
      await expect(modal).toBeVisible()
      // Há rolagem interna (o teste vale), e ela começa no topo: título e primeira pessoa à vista, foco no título.
      expect(await modal.evaluate((d) => d.scrollHeight > d.clientHeight)).toBe(true)
      expect(await modal.evaluate((d) => d.scrollTop)).toBe(0)
      await expect(modal.getByRole('heading', { name: 'Aniversariantes de hoje' })).toBeFocused()
      await expect(modal.getByRole('heading', { name: 'Aniversariantes de hoje' })).toBeInViewport()
      await expect(modal.getByText(`Ana Fictícia ${marca}`)).toBeInViewport()
      expect(await foraDaTela(page)).toEqual([])
      await page.keyboard.press('Tab')
      await expect(modal.getByRole('button', { name: 'Fechar' })).toBeFocused()
    }
    try {
      await page.setViewportSize({ width: 320, height: 640 })
      // Fonte do navegador: a modal abre sozinha ao entrar (primeira vez no dia para o admin).
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 13 } })
      await entrar(page, 'admin')
      await conferirInicio()
      await page.keyboard.press('Escape')
      await expect(modal).toBeHidden()
      await expect(titulo(page, 'Mural')).toBeFocused()
      // Raiz a 200 %: reaberta pelo botão do mural; o foco volta a ele.
      const reabrir = page.getByRole('button', { name: 'Ver aniversariantes de hoje' })
      await abrirComTextoAmpliado(page, cdp, 'raiz', '/', () => reabrir)
      await reabrir.click()
      await conferirInicio()
      await modal.getByRole('button', { name: 'Fechar' }).press('Enter')
      await expect(modal).toBeHidden()
      await expect(reabrir).toBeFocused()
    } finally {
      await textoNormal(cdp)
      for (const id of contas) {
        const detalhe = (await admin.get(`/api/usuarios/${id}`)) as { versao: number }
        await admin.enviar('PUT', `/api/usuarios/${id}/situacao`, { situacao: 'Inativo', versao: detalhe.versao })
      }
    }
  })
})
