import { act, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { SENHA_CORRETA, SUPERVISOR, criarBackendFalso } from '../testes/backendFalso'
import { renderizar } from '../testes/renderizar'

afterEach(() => {
  document.cookie = 'XSRF-TOKEN=; Max-Age=0; path=/'
})

// Sem CSS no jsdom, as duas navegações estão no DOM: a do cabeçalho/menu lateral e a do painel do celular (<dialog>).
const foraDoPainel = (lista: HTMLElement[]) => lista.find((el) => !el.closest('dialog'))!
const barraDeModulos = () => foraDoPainel(screen.getAllByRole('navigation', { name: 'Módulos', hidden: true }))
const menuLateral = () => within(screen.getByRole('complementary'))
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
    expect(barra.getAllByRole('link')).toHaveLength(1)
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

  it('a área de trabalho continua sendo a entrada, sem menu lateral, e leva à Laminação', async () => {
    criarBackendFalso({ sessao: SUPERVISOR })
    const { roteador } = renderizar('/')
    await titulo('Área de trabalho')
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(within(barraDeModulos()).getByRole('link', { name: 'Laminação' })).not.toHaveAttribute('aria-current')

    await userEvent.setup().click(screen.getByRole('link', { name: 'Abrir Laminação' }))

    await titulo('Ordens de produção')
    expect(roteador.state.location.pathname).toBe('/laminacao/ordens-de-producao')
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
  it('abre pelo botão de menu com módulos e funções; escolher uma página fecha o painel e navega', async () => {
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
    const dentro = within(painel())
    expect(painel()).toHaveAccessibleName('Menu')
    expect(dentro.getByRole('link', { name: 'Laminação' })).toHaveAttribute('aria-current', 'true')
    expect(dentro.getByText('Extrusão', { exact: false })).toHaveTextContent('Extrusão Em breve')
    expect(dentro.getByRole('link', { name: 'Ordens de produção' })).toHaveAttribute('aria-current', 'page')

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
    await u.click(within(painel()).getByRole('heading', { name: 'Menu' })) // clique dentro não fecha
    expect(painel()).toHaveAttribute('open')
    expect(roteador.state.location.pathname).toBe('/laminacao/perfis')
  })
})
