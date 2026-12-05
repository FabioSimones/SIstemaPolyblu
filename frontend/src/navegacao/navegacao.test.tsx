import { act, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { PADRAO, SENHA_CORRETA, SUPERVISOR, criarBackendFalso, json } from '../testes/backendFalso'
import { renderizar } from '../testes/renderizar'

afterEach(() => {
  document.cookie = 'XSRF-TOKEN=; Max-Age=0; path=/'
})

// Sem CSS no jsdom, as duas navegações estão no DOM: a do cabeçalho/menu lateral e a do painel do celular (<dialog>).
const foraDoPainel = (lista: HTMLElement[]) => lista.find((el) => !el.closest('dialog'))!
// Cabeçalho: landmark "Navegação" com o Mural e a lista "Módulos" (no painel, a nav "Módulos" não tem lista rotulada).
const navDoCabecalho = () => foraDoPainel(screen.getAllByRole('navigation', { name: 'Navegação', hidden: true }))
const barraDeModulos = () => foraDoPainel(screen.getAllByRole('list', { name: 'Módulos', hidden: true }))
const muralNoCabecalho = () => foraDoPainel(screen.getAllByRole('link', { name: 'Mural', hidden: true }))
const menuLateral = () => within(screen.getByRole('navigation', { name: /^Funções d/ }).closest('aside')!)
const painel = () => document.querySelector('dialog')!
const titulo = (nome: string) => screen.findByRole('heading', { level: 1, name: nome })

describe('navegação por módulos', () => {
  it('acesso direto a uma função: título com foco, módulo e função ativos e título da janela', async () => {
    criarBackendFalso({ sessao: SUPERVISOR })
    renderizar('/laminacao/perfis')

    expect(await titulo('Perfis')).toHaveFocus()
    expect(document.title).toBe('Perfis — Laminação — Polyline')
    expect(within(barraDeModulos()).getByRole('link', { name: 'Laminação' })).toHaveAttribute('aria-current', 'true')
    expect(menuLateral().getByRole('link', { name: 'Perfis' })).toHaveAttribute('aria-current', 'page')
    expect(menuLateral().getByRole('link', { name: 'Ordens de produção' })).not.toHaveAttribute('aria-current')
    expect(screen.getByText(/ainda não está disponível/)).toBeInTheDocument()
  })

  it('/laminacao abre a entrada prioritária, Ordens de produção, que vem primeiro no menu', async () => {
    criarBackendFalso({ sessao: SUPERVISOR })
    const { roteador } = renderizar('/laminacao')

    await titulo('Ordens de produção')
    expect(roteador.state.location.pathname).toBe('/laminacao/ordens-de-producao')
    expect(menuLateral().getAllByRole('link')[0]).toHaveAccessibleName('Ordens de produção')
  })

  it('módulos indisponíveis aparecem como "Em breve" e não são links', async () => {
    criarBackendFalso({ sessao: SUPERVISOR })
    renderizar('/laminacao/perfis')
    await titulo('Perfis')

    const barra = within(barraDeModulos())
    for (const nome of ['Extrusão', 'Refilação', 'Estoque', 'Manutenção']) {
      expect(barra.queryByRole('link', { name: new RegExp(nome) })).not.toBeInTheDocument()
      expect(barra.getByText(nome, { exact: false })).toHaveTextContent(`${nome} Em breve`)
    }
    // Disponíveis: Laminação e, para quem gerencia usuários (Supervisor), Administração.
    expect(barra.getAllByRole('link').map((l) => l.textContent)).toEqual(['Laminação', 'Administração'])
  })

  it('o menu lateral navega; voltar e avançar mantêm página e item ativo corretos', async () => {
    criarBackendFalso({ sessao: SUPERVISOR })
    const { roteador } = renderizar('/laminacao/ordens-de-producao')
    await titulo('Ordens de produção')

    await userEvent.setup().click(menuLateral().getByRole('link', { name: 'Conferência' }))
    expect(await titulo('Conferência')).toHaveFocus()
    expect(menuLateral().getByRole('link', { name: 'Conferência' })).toHaveAttribute('aria-current', 'page')

    await act(() => roteador.navigate(-1))
    await titulo('Ordens de produção')
    expect(menuLateral().getByRole('link', { name: 'Ordens de produção' })).toHaveAttribute('aria-current', 'page')
    expect(menuLateral().getByRole('link', { name: 'Conferência' })).not.toHaveAttribute('aria-current')

    await act(() => roteador.navigate(1))
    await titulo('Conferência')
  })

  it('recolher e expandir: o nome do botão diz a ação e os links mantêm o nome acessível', async () => {
    criarBackendFalso({ sessao: SUPERVISOR })
    renderizar('/laminacao/perfis')
    await titulo('Perfis')
    const u = userEvent.setup()
    const lista = menuLateral().getByRole('navigation', { name: 'Funções da Laminação' })
    expect(lista).toHaveAttribute('data-recolhido', 'false')

    await u.click(menuLateral().getByRole('button', { name: 'Recolher menu' }))
    expect(lista).toHaveAttribute('data-recolhido', 'true')
    expect(menuLateral().queryByRole('button', { name: 'Recolher menu' })).not.toBeInTheDocument()
    for (const nome of ['Ordens de produção', 'Conferência', 'Perfis', 'Cores da base', 'Lâminas e acabamentos']) {
      expect(menuLateral().getByRole('link', { name: nome })).toBeInTheDocument()
    }
    expect(menuLateral().getByRole('link', { name: 'Perfis' })).toHaveAttribute('aria-current', 'page')

    await u.click(menuLateral().getByRole('button', { name: 'Expandir menu' }))
    expect(lista).toHaveAttribute('data-recolhido', 'false')
  })

  it('o mural é a entrada, sem menu lateral nem módulos em cartão; a barra leva à Laminação', async () => {
    criarBackendFalso({ sessao: SUPERVISOR })
    const { roteador } = renderizar('/')
    expect(await titulo('Mural')).toHaveFocus()
    expect(document.title).toBe('Mural — Polyline')
    expect(screen.queryByRole('navigation', { name: /^Funções d/ })).not.toBeInTheDocument()
    expect(within(barraDeModulos()).getByRole('link', { name: 'Laminação' })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('link', { name: 'Polyline, mural' })).toHaveAttribute('href', '/')
    expect(muralNoCabecalho()).toHaveAttribute('aria-current', 'page')

    await userEvent.setup().click(within(barraDeModulos()).getByRole('link', { name: 'Laminação' }))

    await titulo('Ordens de produção')
    expect(roteador.state.location.pathname).toBe('/laminacao/ordens-de-producao')
  })

  it('cabeçalho: "Mural" escrito, fora da lista de módulos, atual só no mural; o logotipo continua levando a ele', async () => {
    criarBackendFalso({ sessao: SUPERVISOR })
    const { roteador } = renderizar('/laminacao/perfis')
    await titulo('Perfis')
    const mural = muralNoCabecalho()
    expect(mural).toHaveTextContent('Mural')
    expect(mural).toHaveAttribute('href', '/')
    expect(mural).not.toHaveAttribute('aria-current')
    expect(mural.closest('header')).not.toBeNull()
    expect(barraDeModulos()).not.toContainElement(mural) // não é um módulo...
    expect(navDoCabecalho()).toContainElement(mural) // ...mas está no mesmo landmark de navegação
    expect(navDoCabecalho()).toContainElement(barraDeModulos())
    expect(screen.getByRole('link', { name: 'Polyline, mural' })).toHaveAttribute('href', '/')

    await userEvent.setup().click(mural)
    expect(await titulo('Mural')).toHaveFocus()
    expect(roteador.state.location.pathname).toBe('/')
    expect(muralNoCabecalho()).toHaveAttribute('aria-current', 'page')
    expect(within(barraDeModulos()).getByRole('link', { name: 'Laminação' })).not.toHaveAttribute('aria-current')
  })

  it('sem sessão, o acesso direto leva à entrada e, depois do login, volta à mesma função', async () => {
    criarBackendFalso()
    const { roteador } = renderizar('/laminacao/cores-da-base')
    await screen.findByRole('heading', { name: 'Entrar' })
    expect(roteador.state.location.search).toBe('?retorno=' + encodeURIComponent('/laminacao/cores-da-base'))

    const u = userEvent.setup()
    await u.type(screen.getByLabelText('Usuário'), 'supervisor')
    await u.type(screen.getByLabelText('Senha'), SENHA_CORRETA)
    await u.click(screen.getByRole('button', { name: 'Entrar' }))

    await titulo('Cores da base')
    expect(menuLateral().getByRole('link', { name: 'Cores da base' })).toHaveAttribute('aria-current', 'page')
  })

  it('função inexistente no módulo cai em "Página não encontrada"', async () => {
    criarBackendFalso({ sessao: SUPERVISOR })
    renderizar('/laminacao/nao-existe')
    expect(await screen.findByRole('heading', { name: 'Página não encontrada' })).toBeInTheDocument()
  })
})

describe('painel do celular', () => {
  it('dentro de um módulo, abre nas funções dele; escolher uma função fecha o painel e navega', async () => {
    criarBackendFalso({ sessao: SUPERVISOR })
    const { roteador } = renderizar('/laminacao/ordens-de-producao')
    await titulo('Ordens de produção')
    const u = userEvent.setup()
    const abrir = screen.getByRole('button', { name: 'Abrir menu' })
    expect(abrir).toHaveAttribute('aria-expanded', 'false')
    expect(abrir).toHaveAttribute('aria-haspopup', 'dialog')

    await u.click(abrir)
    expect(painel()).toHaveAttribute('open')
    expect(abrir).toHaveAttribute('aria-expanded', 'true')
    expect(within(painel()).getByRole('button', { name: 'Fechar menu' })).toHaveFocus()
    const dentro = within(painel())
    expect(painel()).toHaveAccessibleName('Navegação Laminação')
    expect(dentro.getByRole('heading', { level: 3, name: 'Laminação' })).toBeInTheDocument()
    expect(dentro.getByRole('button', { name: 'Voltar aos módulos' })).toBeInTheDocument()
    expect(dentro.getByRole('link', { name: 'Ordens de produção' })).toHaveAttribute('aria-current', 'page')
    // Nível do módulo: nada do nível principal (nem o Mural).
    expect(dentro.queryByRole('navigation', { name: 'Módulos' })).not.toBeInTheDocument()
    expect(dentro.queryByRole('link', { name: 'Mural' })).not.toBeInTheDocument()
    expect(dentro.queryByText('Extrusão', { exact: false })).not.toBeInTheDocument()

    await u.click(dentro.getByRole('link', { name: 'Lâminas e acabamentos' }))

    expect(painel()).not.toHaveAttribute('open')
    expect(abrir).toHaveAttribute('aria-expanded', 'false')
    await titulo('Lâminas e acabamentos')
    expect(roteador.state.location.pathname).toBe('/laminacao/laminas-e-acabamentos')
  })

  it('fecha pelo botão "Fechar menu" e pelo fundo, sem navegar', async () => {
    criarBackendFalso({ sessao: SUPERVISOR })
    const { roteador } = renderizar('/laminacao/perfis')
    await titulo('Perfis')
    const u = userEvent.setup()
    const abrir = screen.getByRole('button', { name: 'Abrir menu' })

    await u.click(abrir)
    await u.click(within(painel()).getByRole('button', { name: 'Fechar menu' }))
    expect(painel()).not.toHaveAttribute('open')

    await u.click(abrir)
    fireEvent.click(painel()) // clique no próprio <dialog> = clique no fundo escurecido
    expect(painel()).not.toHaveAttribute('open')

    await u.click(abrir)
    await u.click(within(painel()).getByRole('heading', { name: 'Navegação' })) // clique dentro não fecha
    expect(painel()).toHaveAttribute('open')
    expect(roteador.state.location.pathname).toBe('/laminacao/perfis')
  })
})

describe('painel em dois níveis', () => {
  const OPERADOR = { usuario: 'operador', roles: ['Operador'], trocaDeSenhaObrigatoria: false, imagem: PADRAO }
  const abrirPainel = async (u: ReturnType<typeof userEvent.setup>) => {
    await u.click(screen.getByRole('button', { name: 'Abrir menu' }))
    return within(painel())
  }

  it('no mural, abre no nível principal "Navegação": Mural separado do grupo "Módulos", sem funções', async () => {
    criarBackendFalso({ sessao: SUPERVISOR })
    renderizar('/')
    await titulo('Mural')
    const dentro = await abrirPainel(userEvent.setup())

    expect(painel()).toHaveAccessibleName('Navegação')
    expect(dentro.getByRole('heading', { level: 2, name: 'Navegação' })).toBeInTheDocument()
    const grupo = dentro.getByRole('region', { name: 'Módulos' })
    const mural = dentro.getByRole('link', { name: 'Mural' })
    expect(mural).toHaveAttribute('aria-current', 'page')
    expect(grupo).not.toContainElement(mural) // no nível principal, fora do grupo dos módulos
    expect(mural.compareDocumentPosition(grupo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy() // Mural vem antes
    const modulos = within(within(grupo).getByRole('navigation', { name: 'Módulos' }))
    expect(modulos.queryByRole('link', { name: 'Mural' })).not.toBeInTheDocument()
    expect(modulos.getByRole('button', { name: 'Laminação, ver funções' })).not.toHaveAttribute('aria-current')
    expect(modulos.getByRole('button', { name: 'Administração, ver funções' })).toBeInTheDocument()
    for (const nome of ['Extrusão', 'Refilação', 'Estoque', 'Manutenção']) {
      expect(modulos.getByText(nome, { exact: false })).toHaveTextContent(`${nome} Em breve`)
      expect(modulos.queryByRole('button', { name: new RegExp(nome) })).not.toBeInTheDocument()
    }
    for (const funcao of ['Ordens de produção', 'Perfis', 'Usuários']) {
      expect(dentro.queryByRole('link', { name: funcao })).not.toBeInTheDocument()
    }
  })

  it('entrar num módulo troca o nível sem navegar, com foco no título; voltar devolve o foco ao botão', async () => {
    criarBackendFalso({ sessao: SUPERVISOR })
    const { roteador } = renderizar('/')
    await titulo('Mural')
    const u = userEvent.setup()
    const dentro = await abrirPainel(u)

    await u.click(dentro.getByRole('button', { name: 'Laminação, ver funções' }))
    expect(painel()).toHaveAttribute('open')
    expect(roteador.state.location.pathname).toBe('/')
    expect(dentro.getByRole('heading', { level: 3, name: 'Laminação' })).toHaveFocus()
    expect(painel()).toHaveAccessibleName('Navegação Laminação')
    const laminacao = within(dentro.getByRole('navigation', { name: 'Funções da Laminação' }))
    expect(laminacao.getAllByRole('link').map((l) => l.textContent)).toEqual([
      'Ordens de produção', 'Conferência', 'Perfis', 'Cores da base', 'Lâminas e acabamentos',
    ])
    expect(dentro.getByText('Produção')).toBeInTheDocument()
    expect(dentro.getByText('Cadastros')).toBeInTheDocument()
    expect(dentro.queryByRole('link', { name: 'Usuários' })).not.toBeInTheDocument()
    expect(dentro.queryByRole('navigation', { name: 'Módulos' })).not.toBeInTheDocument()

    await u.click(dentro.getByRole('button', { name: 'Voltar aos módulos' }))
    expect(dentro.getByRole('button', { name: 'Laminação, ver funções' })).toHaveFocus()
    expect(dentro.queryByRole('heading', { level: 3, name: 'Laminação' })).not.toBeInTheDocument()
    expect(roteador.state.location.pathname).toBe('/')
    expect(painel()).toHaveAccessibleName('Navegação')
    expect(dentro.getByRole('link', { name: 'Mural' })).toBeInTheDocument()

    await u.click(dentro.getByRole('button', { name: 'Administração, ver funções' }))
    expect(dentro.getByRole('heading', { level: 3, name: 'Administração' })).toHaveFocus()
    expect(within(dentro.getByRole('navigation', { name: 'Funções da Administração' })).getAllByRole('link').map((l) => l.textContent)).toEqual(['Usuários', 'Informativos'])
    expect(dentro.queryByRole('link', { name: 'Perfis' })).not.toBeInTheDocument()
  })

  it('voltar aos módulos preserva a página aberta e mostra o módulo dela como atual, diferente do explorado', async () => {
    criarBackendFalso({ sessao: SUPERVISOR })
    const { roteador } = renderizar('/laminacao/perfis')
    await titulo('Perfis')
    const u = userEvent.setup()
    const dentro = await abrirPainel(u)

    await u.click(dentro.getByRole('button', { name: 'Voltar aos módulos' }))
    expect(roteador.state.location.pathname).toBe('/laminacao/perfis')
    expect(dentro.getByRole('button', { name: 'Laminação, ver funções' })).toHaveAttribute('aria-current', 'true')

    // Explorar a Administração não muda o módulo atual (Laminação) nem a página.
    await u.click(dentro.getByRole('button', { name: 'Administração, ver funções' }))
    await u.click(dentro.getByRole('button', { name: 'Voltar aos módulos' }))
    expect(dentro.getByRole('button', { name: 'Laminação, ver funções' })).toHaveAttribute('aria-current', 'true')
    expect(dentro.getByRole('button', { name: 'Administração, ver funções' })).not.toHaveAttribute('aria-current')
    expect(roteador.state.location.pathname).toBe('/laminacao/perfis')
    await titulo('Perfis')
  })

  it('escolher uma função de outro módulo navega e fecha; ao reabrir, o painel segue a nova rota', async () => {
    criarBackendFalso({ sessao: SUPERVISOR }).substituir('GET /api/usuarios', () => json(200, []))
    const { roteador } = renderizar('/laminacao/perfis')
    await titulo('Perfis')
    const u = userEvent.setup()
    let dentro = await abrirPainel(u)
    await u.click(dentro.getByRole('button', { name: 'Voltar aos módulos' }))
    await u.click(dentro.getByRole('button', { name: 'Administração, ver funções' }))
    await u.click(dentro.getByRole('link', { name: 'Usuários' }))

    expect(painel()).not.toHaveAttribute('open')
    await titulo('Usuários')
    expect(roteador.state.location.pathname).toBe('/administracao/usuarios')

    dentro = await abrirPainel(u)
    expect(dentro.getByRole('heading', { level: 3, name: 'Administração' })).toBeInTheDocument()
    expect(dentro.getByRole('link', { name: 'Usuários' })).toHaveAttribute('aria-current', 'page')
  })

  it('fechado com Esc enquanto explora outro módulo, reabre no módulo da página atual', async () => {
    criarBackendFalso({ sessao: SUPERVISOR })
    renderizar('/laminacao/perfis')
    await titulo('Perfis')
    const u = userEvent.setup()
    let dentro = await abrirPainel(u)
    await u.click(dentro.getByRole('button', { name: 'Voltar aos módulos' }))
    await u.click(dentro.getByRole('button', { name: 'Administração, ver funções' }))
    expect(painel()).toHaveAccessibleName('Navegação Administração')
    painel().close() // como o Esc no navegador (o jsdom não fecha o <dialog> pelo teclado; coberto no e2e)

    dentro = await abrirPainel(u)
    expect(painel()).toHaveAccessibleName('Navegação Laminação')
    expect(dentro.getByRole('link', { name: 'Perfis' })).toHaveAttribute('aria-current', 'page')
    expect(dentro.queryByRole('link', { name: 'Usuários' })).not.toBeInTheDocument()
  })

  it('Operador: sem Administração no painel; em /administracao abre no nível principal, sem menu lateral', async () => {
    criarBackendFalso({ sessao: OPERADOR })
    renderizar('/administracao/usuarios')
    await titulo('Acesso negado')
    expect(screen.queryByRole('navigation', { name: /^Funções d/ })).not.toBeInTheDocument()
    const dentro = await abrirPainel(userEvent.setup())

    expect(painel()).toHaveAccessibleName('Navegação')
    expect(dentro.getByRole('button', { name: 'Laminação, ver funções' })).not.toHaveAttribute('aria-current')
    expect(dentro.queryByRole('button', { name: /Administração/ })).not.toBeInTheDocument()
    expect(dentro.queryByText('Administração')).not.toBeInTheDocument()
  })
})
