import { notifyManager } from '@tanstack/react-query'
import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AniversariantesDoMes, InformativoDoMural } from '../../api/mural'
import { MURAL_VAZIO, PADRAO, SENHA_CORRETA, SUPERVISOR, adiada, criarBackendFalso, json, problema } from '../../testes/backendFalso'
import { renderizar } from '../../testes/renderizar'
import { INTERVALO_DOS_COMUNICADOS } from './Comunicados'

afterEach(() => {
  vi.useRealTimers()
  notifyManager.setScheduler((avisar) => setTimeout(avisar, 0)) // o padrão da biblioteca
  document.cookie = 'XSRF-TOKEN=; Max-Age=0; path=/'
})

// Dois aniversariantes hoje (um slide só) e um no fim do mês, que não entra na modal.
const HOJE: AniversariantesDoMes = {
  mes: 12,
  dia: 4,
  aniversariantes: [
    { nome: 'Ana Lima', dia: 4, mes: 12, hoje: true, imagem: PADRAO },
    { nome: 'Bruno Costa', dia: 4, mes: 12, hoje: true, imagem: { tipo: 'avatar', avatar: 'avatar-02' } },
    { nome: 'Carla Dias', dia: 20, mes: 12, hoje: false, imagem: PADRAO },
  ],
}
const INFORMATIVOS: InformativoDoMural[] = [
  { id: 1, titulo: 'Parada programada', texto: 'Linha 2 parada.', imagem: null, descricaoDaImagem: null },
  { id: 2, titulo: 'Inventário', texto: 'Contagem na sexta.', imagem: null, descricaoDaImagem: null },
]

/** A modal de comunicados (montada na área autenticada, aberta ou não). */
const modal = () => screen.getByRole('heading', { level: 2, name: 'Comunicados', hidden: true }).closest('dialog')!
const algumaAberta = () => document.querySelector('dialog[open]')
const titulo = (nome: string) => screen.findByRole('heading', { level: 1, name: nome })
const slide = () => within(screen.getByRole('region', { name: 'Sequência de comunicados' })).getByRole('group')

function comComunicados(aniversariantes: AniversariantesDoMes = HOJE, informativos: InformativoDoMural[] = INFORMATIVOS) {
  const backend = criarBackendFalso({ sessao: SUPERVISOR })
  backend.substituir('GET /api/mural/aniversariantes', () => json(200, aniversariantes))
  backend.substituir('GET /api/mural/informativos', () => json(200, informativos))
  return backend
}

async function entrarPeloFormulario(u: ReturnType<typeof userEvent.setup>) {
  await u.type(await screen.findByLabelText('Usuário'), 'supervisor')
  await u.type(screen.getByLabelText('Senha'), SENHA_CORRETA)
  await u.click(screen.getByRole('button', { name: 'Entrar' }))
}

/**
 * Relógio controlado (setTimeout falso). O Testing Library só adianta um relógio falso que reconhece como do Jest
 * (depois de cada ação ele espera um setTimeout(0)); a ponte `jest` aponta para o do Vitest. O TanStack Query entrega
 * os resultados com setTimeout(0): passa a entregar em microtarefa.
 */
function relogio() {
  notifyManager.setScheduler(queueMicrotask)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  vi.stubGlobal('jest', { advanceTimersByTime: (ms: number) => vi.advanceTimersByTime(ms) })
  return {
    u: userEvent.setup({ advanceTimers: vi.advanceTimersByTime }),
    passar: (ms: number) => act(() => vi.advanceTimersByTime(ms)),
  }
}

describe('comunicados de entrada', () => {
  it('depois do login: uma modal com os aniversariantes de hoje juntos e os informativos; não reabre ao navegar', async () => {
    const backend = comComunicados()
    backend.estado.sessao = null
    const resposta = adiada<Response>()
    backend.substituir('GET /api/mural/informativos', () => resposta.promessa)
    renderizar('/entrar')
    const u = userEvent.setup()
    await entrarPeloFormulario(u)
    await titulo('Mural')
    // Só abre quando as duas consultas respondem (nunca com metade dos comunicados).
    expect(modal()).not.toHaveAttribute('open')
    await act(async () => resposta.resolver(json(200, INFORMATIVOS)))

    const janela = await screen.findByRole('dialog', { name: 'Comunicados' })
    expect(within(janela).getByRole('heading', { level: 2, name: 'Comunicados' })).toHaveFocus()
    expect(slide()).toHaveAccessibleName('1 de 3')
    expect(within(slide()).getByRole('heading', { level: 3 })).toHaveTextContent('Aniversariantes de hoje')
    // Um slide com todas as pessoas de hoje: nome e imagem, sem ano nem contato; Carla (dia 20) não entra.
    expect(within(slide()).getAllByRole('listitem').map((i) => i.textContent)).toEqual(['AAna Lima', 'Bruno Costa'])
    expect(slide().querySelectorAll('img')).toHaveLength(1) // avatar do Bruno; a Ana tem a inicial
    await u.tab()
    expect(within(janela).getByRole('button', { name: 'Fechar comunicados' })).toHaveFocus()

    await u.click(within(janela).getByRole('button', { name: 'Próximo comunicado' }))
    expect(within(slide()).getByRole('heading', { level: 3 })).toHaveTextContent('Parada programada')
    await u.click(within(janela).getByRole('button', { name: 'Fechar comunicados' }))
    expect(janela).not.toHaveAttribute('open')
    expect(screen.getByRole('heading', { level: 1, name: 'Mural' })).toHaveFocus()

    // Navegar entre módulos e voltar ao mural não é login novo.
    const modulos = screen.getByRole('list', { name: 'Módulos' })
    await u.click(within(modulos).getByRole('link', { name: 'Administração' }))
    await titulo('Usuários')
    await u.click(screen.getByRole('link', { name: 'Polyline, mural' }))
    await titulo('Mural')
    expect(modal()).not.toHaveAttribute('open')
  }, 15_000) // login, modal e navegação completa no jsdom

  it('com troca obrigatória de senha: nada antes da troca; a modal abre depois dela', async () => {
    const backend = comComunicados()
    const pendente = { usuario: 'supervisor', roles: [], trocaDeSenhaObrigatoria: true, imagem: PADRAO }
    backend.estado.sessao = null
    backend.substituir('POST /api/auth/login', () => {
      backend.estado.sessao = pendente
      return json(200, pendente)
    })
    backend.substituir('POST /api/auth/senha', () => {
      backend.estado.sessao = SUPERVISOR
      return json(200, SUPERVISOR)
    })
    renderizar('/entrar')
    const u = userEvent.setup()
    await entrarPeloFormulario(u)
    expect(await titulo('Troque sua senha')).toHaveFocus()
    expect(algumaAberta()).toBeNull()
    expect(backend.rotas().filter((r) => r.includes('/api/mural'))).toEqual([])

    await u.type(screen.getByLabelText('Senha temporária'), 'Temporaria-123')
    await u.type(screen.getByLabelText('Nova senha'), 'Nova-senha-123')
    await u.type(screen.getByLabelText('Confirme a nova senha'), 'Nova-senha-123')
    await u.click(screen.getByRole('button', { name: 'Trocar senha' }))
    expect(await screen.findByRole('dialog', { name: 'Comunicados' })).toHaveAttribute('open')
  })

  it('sessão que já existia (página atualizada): não abre sozinha; "Ver comunicados" abre e devolve o foco', async () => {
    comComunicados()
    renderizar('/')
    await titulo('Mural')
    const ver = await screen.findByRole('button', { name: 'Ver comunicados' })
    expect(modal()).not.toHaveAttribute('open')

    const u = userEvent.setup()
    await u.click(ver)
    expect(modal()).toHaveAttribute('open')
    expect(slide()).toHaveAccessibleName('1 de 3')
    await u.keyboard('{Escape}') // jsdom: o Esc não fecha <dialog>; o fechamento abaixo faz o papel do navegador
    act(() => modal().close())
    expect(ver).toHaveFocus()
  })

  it('com o painel do celular aberto, espera ele fechar em vez de perder os comunicados', async () => {
    const backend = comComunicados()
    backend.estado.sessao = null
    const resposta = adiada<Response>()
    backend.substituir('GET /api/mural/informativos', () => resposta.promessa)
    renderizar('/entrar')
    const u = userEvent.setup()
    await entrarPeloFormulario(u)
    await titulo('Mural')
    await u.click(screen.getByRole('button', { name: 'Abrir menu' }))
    await act(async () => resposta.resolver(json(200, INFORMATIVOS)))
    await screen.findByRole('button', { name: 'Ver comunicados' })
    expect([...document.querySelectorAll('dialog[open]')].map((d) => d.querySelector('h2')?.textContent)).toEqual(['Navegação'])

    act(() => (document.querySelector('dialog[open]') as HTMLDialogElement).close())
    expect(modal()).toHaveAttribute('open')
    expect(slide()).toHaveAccessibleName('1 de 3')
  }, 15_000)

  it('se uma consulta falha, mostra o que veio da outra', async () => {
    const backend = comComunicados()
    backend.estado.sessao = null
    backend.substituir('GET /api/mural/informativos', () => problema(503, 'Serviço indisponível'))
    renderizar('/entrar')
    await entrarPeloFormulario(userEvent.setup())
    expect(await screen.findByRole('dialog', { name: 'Comunicados' })).toHaveAttribute('open')
    expect(slide()).toHaveAccessibleName('1 de 1')
    expect(within(slide()).getByRole('heading', { level: 3 })).toHaveTextContent('Aniversariantes de hoje')
  })

  it('sem comunicados aplicáveis: o login não abre modal vazia', async () => {
    const backend = comComunicados(MURAL_VAZIO, [])
    backend.estado.sessao = null
    renderizar('/entrar')
    await entrarPeloFormulario(userEvent.setup())
    expect(await screen.findByText('Nenhum informativo publicado no momento.')).toBeInTheDocument()
    expect(await screen.findByText('Nenhum aniversariante neste mês.')).toBeInTheDocument()
    expect(algumaAberta()).toBeNull()
    expect(screen.queryByRole('button', { name: 'Ver comunicados' })).not.toBeInTheDocument()
  })
})

describe('carrossel dos comunicados (relógio controlado)', () => {
  async function abrir(u: ReturnType<typeof userEvent.setup>) {
    renderizar('/')
    await u.click(await screen.findByRole('button', { name: 'Ver comunicados' }))
    return screen.getByRole('region', { name: 'Sequência de comunicados' })
  }

  it('avança a cada 5 s, volta ao primeiro sem fechar, pausa com o mouse e com "Pausar", e retoma', async () => {
    comComunicados()
    const { u, passar } = relogio()
    const carrossel = await abrir(u)
    expect(within(carrossel).getByRole('button', { name: 'Pausar' })).toBeInTheDocument()

    passar(INTERVALO_DOS_COMUNICADOS - 1)
    expect(slide()).toHaveAccessibleName('1 de 3')
    passar(1)
    expect(slide()).toHaveAccessibleName('2 de 3')
    passar(INTERVALO_DOS_COMUNICADOS)
    passar(INTERVALO_DOS_COMUNICADOS)
    expect(slide()).toHaveAccessibleName('1 de 3') // depois do último, o primeiro; a modal continua aberta
    expect(modal()).toHaveAttribute('open')

    await u.hover(carrossel)
    passar(3 * INTERVALO_DOS_COMUNICADOS)
    expect(slide()).toHaveAccessibleName('1 de 3')
    await u.unhover(carrossel)
    passar(INTERVALO_DOS_COMUNICADOS)
    expect(slide()).toHaveAccessibleName('2 de 3')

    await u.click(within(carrossel).getByRole('button', { name: 'Pausar' }))
    await u.unhover(carrossel)
    passar(3 * INTERVALO_DOS_COMUNICADOS)
    expect(slide()).toHaveAccessibleName('2 de 3')
    await u.click(within(carrossel).getByRole('button', { name: 'Retomar' }))
    await u.unhover(carrossel)
    passar(INTERVALO_DOS_COMUNICADOS)
    expect(slide()).toHaveAccessibleName('3 de 3')
  })

  // A pausa pelo foco do teclado depende de :focus-visible, que o jsdom não calcula: coberta em e2e/mural.spec.ts.
  it('anterior/próximo pausam até "Retomar"; o avanço não move o foco', async () => {
    comComunicados()
    const { u, passar } = relogio()
    const carrossel = await abrir(u)

    await u.click(within(carrossel).getByRole('button', { name: 'Comunicado anterior' }))
    await u.unhover(carrossel)
    expect(slide()).toHaveAccessibleName('3 de 3')
    expect(within(carrossel).getByRole('button', { name: 'Retomar' })).toBeInTheDocument()
    passar(3 * INTERVALO_DOS_COMUNICADOS)
    expect(slide()).toHaveAccessibleName('3 de 3')

    await u.click(within(carrossel).getByRole('button', { name: 'Retomar' }))
    await u.unhover(carrossel)
    const pausar = within(carrossel).getByRole('button', { name: 'Pausar' })
    expect(pausar).toHaveFocus()
    passar(INTERVALO_DOS_COMUNICADOS)
    expect(slide()).toHaveAccessibleName('1 de 3')
    expect(pausar).toHaveFocus() // o avanço não mexe no foco
  })

  it('fechar encerra o temporizador; ao reabrir, começa do primeiro', async () => {
    comComunicados()
    const { u, passar } = relogio()
    const definir = vi.spyOn(window, 'setTimeout')
    const limpar = vi.spyOn(window, 'clearTimeout')
    await abrir(u)
    const chamada = definir.mock.calls.findLastIndex(([, ms]) => ms === INTERVALO_DOS_COMUNICADOS)
    const temporizador = definir.mock.results[chamada]!.value as number

    act(() => modal().close())
    expect(limpar).toHaveBeenCalledWith(temporizador)
    const depois = definir.mock.calls.length
    passar(3 * INTERVALO_DOS_COMUNICADOS)
    expect(definir.mock.calls.slice(depois).some(([, ms]) => ms === INTERVALO_DOS_COMUNICADOS)).toBe(false)

    await u.click(screen.getByRole('button', { name: 'Ver comunicados' }))
    expect(slide()).toHaveAccessibleName('1 de 3')
  })

  it('com movimento reduzido, começa pausado', async () => {
    comComunicados()
    vi.stubGlobal('matchMedia', (consulta: string) => ({ matches: consulta.includes('prefers-reduced-motion'), media: consulta, addEventListener() {}, removeEventListener() {} }))
    const { u, passar } = relogio()
    const carrossel = await abrir(u)
    expect(within(carrossel).getByRole('button', { name: 'Retomar' })).toBeInTheDocument()
    await u.unhover(carrossel)
    passar(3 * INTERVALO_DOS_COMUNICADOS)
    expect(slide()).toHaveAccessibleName('1 de 3')
  })

  it('com um comunicado só: sem controles nem temporizador', async () => {
    comComunicados(MURAL_VAZIO, [INFORMATIVOS[0]!])
    const { u } = relogio()
    const definir = vi.spyOn(window, 'setTimeout')
    const carrossel = await abrir(u)
    expect(within(carrossel).getByRole('heading', { level: 3 })).toHaveTextContent('Parada programada')
    expect(within(carrossel).queryByRole('button')).not.toBeInTheDocument()
    expect(definir.mock.calls.some(([, ms]) => ms === INTERVALO_DOS_COMUNICADOS)).toBe(false)
  })
})
