import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import type { AniversariantesDoMes, InformativoDoMural } from '../../api/mural'
import { MURAL_VAZIO, PADRAO, SUPERVISOR, adiada, criarBackendFalso, json, problema } from '../../testes/backendFalso'
import { renderizar } from '../../testes/renderizar'

afterEach(() => {
  document.cookie = 'XSRF-TOKEN=; Max-Age=0; path=/'
})

const titulo = (nome: string) => screen.findByRole('heading', { level: 1, name: nome })
const secaoDeAniversariantes = () => within(screen.getByRole('complementary', { name: /^Aniversariantes/ }))
const modal = () => screen.queryByRole('dialog', { name: 'Aniversariantes de hoje' })

const DEZEMBRO: AniversariantesDoMes = {
  mes: 12,
  dia: 3,
  apresentarModal: true,
  aniversariantes: [
    { nome: 'Ana Lima', dia: 3, mes: 12, hoje: true, imagem: PADRAO },
    { nome: 'Bruno Costa', dia: 3, mes: 12, hoje: true, imagem: { tipo: 'avatar', avatar: 'avatar-02' } },
    { nome: 'Carla Dias', dia: 15, mes: 12, hoje: false, imagem: { tipo: 'foto', url: '/api/fotos/abc' } },
  ],
}

const INFORMATIVOS: InformativoDoMural[] = [
  { id: 1, titulo: 'Parada programada', texto: 'Linha 2 parada.\nRetorno às 14h.', imagem: null, descricaoDaImagem: null },
  { id: 2, titulo: 'Treinamento', texto: 'Segurança no setor.', imagem: '/api/informativos/imagens/x', descricaoDaImagem: 'Sala de treinamento' },
  { id: 3, titulo: 'Inventário', texto: 'Contagem na sexta.', imagem: '/api/informativos/imagens/y', descricaoDaImagem: null },
]

describe('mural', () => {
  it('aniversariantes do mês na ordem recebida, com dia/mês, destaque e etiqueta "Hoje"; vazio de informativos', async () => {
    const backend = criarBackendFalso({ sessao: SUPERVISOR })
    backend.substituir('GET /api/mural/aniversariantes', () => json(200, { ...DEZEMBRO, apresentarModal: false }))
    renderizar('/')
    expect(await titulo('Mural')).toHaveFocus()
    expect(await screen.findByRole('heading', { level: 2, name: 'Aniversariantes de dezembro' })).toBeInTheDocument()

    const itens = secaoDeAniversariantes().getAllByRole('listitem')
    // "A": inicial da imagem padrão (oculta para leitores de tela); avatar e foto são imagens.
    expect(itens.map((i) => i.textContent)).toEqual(['AAna Lima03/12Hoje', 'Bruno Costa03/12Hoje', 'Carla Dias15/12'])
    expect(itens[0]).toHaveAttribute('data-hoje', 'true')
    expect(itens[2]).toHaveAttribute('data-hoje', 'false')
    expect(within(itens[2]!).getByText('15/12')).toHaveAttribute('dateTime', '--12-15')
    expect(await screen.findByText('Nenhum informativo publicado no momento.')).toBeInTheDocument()
    expect(modal()).not.toBeInTheDocument() // já apresentada hoje
    expect(backend.quantas('POST /api/mural/aniversariantes/apresentacao')).toBe(0)
  })

  it('sem aniversariantes: mensagem de vazio, sem botão nem modal', async () => {
    const backend = criarBackendFalso({ sessao: SUPERVISOR })
    backend.substituir('GET /api/mural/aniversariantes', () => json(200, { ...MURAL_VAZIO, apresentarModal: true }))
    renderizar('/')
    expect(await screen.findByText('Nenhum aniversariante neste mês.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ver aniversariantes de hoje' })).not.toBeInTheDocument()
    expect(document.querySelector('dialog[open]')).toBeNull()
    expect(backend.quantas('POST /api/mural/aniversariantes/apresentacao')).toBe(0)
  })

  it('a modal abre uma vez com os aniversariantes de hoje e registra a apresentação; reabrir não registra de novo', async () => {
    const backend = criarBackendFalso({ sessao: SUPERVISOR })
    backend.substituir('GET /api/mural/aniversariantes', () => json(200, DEZEMBRO))
    renderizar('/')
    const h1 = await titulo('Mural')

    const janela = (await screen.findByRole('dialog', { name: 'Aniversariantes de hoje' })) as HTMLDialogElement
    expect(janela).toHaveAttribute('open')
    expect(within(janela).getAllByRole('listitem').map((i) => i.textContent)).toEqual(['AAna Lima', 'Bruno Costa'])
    // Foco no título: o diálogo começa no topo mesmo com muitos nomes; Tab leva a "Fechar".
    expect(within(janela).getByRole('heading', { name: 'Aniversariantes de hoje' })).toHaveFocus()
    expect(janela.scrollTop).toBe(0)
    expect(backend.quantas('POST /api/mural/aniversariantes/apresentacao')).toBe(1)
    const u = userEvent.setup()
    await u.tab()
    expect(within(janela).getByRole('button', { name: 'Fechar' })).toHaveFocus()

    await u.click(within(janela).getByRole('button', { name: 'Fechar' }))
    expect(janela).not.toHaveAttribute('open')
    expect(h1).toHaveFocus()

    const reabrir = secaoDeAniversariantes().getByRole('button', { name: 'Ver aniversariantes de hoje' })
    await u.click(reabrir)
    expect(janela).toHaveAttribute('open')
    janela.close() // como o Esc no navegador
    expect(reabrir).toHaveFocus()
    expect(backend.quantas('POST /api/mural/aniversariantes/apresentacao')).toBe(1)
  })

  it('não abre a modal sobre outra janela modal (painel de navegação do celular)', async () => {
    const backend = criarBackendFalso({ sessao: SUPERVISOR })
    const resposta = adiada<Response>()
    backend.substituir('GET /api/mural/aniversariantes', () => resposta.promessa)
    renderizar('/')
    await titulo('Mural')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Abrir menu' }))

    await act(async () => resposta.resolver(json(200, DEZEMBRO)))
    await screen.findByText('Carla Dias')
    expect(screen.getByRole('button', { name: 'Ver aniversariantes de hoje' })).toBeInTheDocument()
    // Só o painel continua aberto.
    expect([...document.querySelectorAll('dialog[open]')].map((d) => d.querySelector('h2')?.textContent)).toEqual(['Menu'])
    expect(backend.quantas('POST /api/mural/aniversariantes/apresentacao')).toBe(0)
  })

  it('a falha de uma seção não derruba a outra, e "Tentar de novo" recarrega só ela', async () => {
    const backend = criarBackendFalso({ sessao: SUPERVISOR })
    backend.substituir('GET /api/mural/informativos', () => problema(503, 'Serviço indisponível'))
    backend.substituir('GET /api/mural/aniversariantes', () => json(200, { ...DEZEMBRO, apresentarModal: false }))
    renderizar('/')

    expect(await screen.findByText(/Não foi possível falar com o servidor/)).toBeInTheDocument()
    expect(await screen.findByText('Carla Dias')).toBeInTheDocument()

    backend.substituir('GET /api/mural/informativos', () => json(200, INFORMATIVOS))
    await userEvent.setup().click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('heading', { level: 3, name: 'Parada programada' })).toBeInTheDocument()
    expect(backend.quantas('GET /api/mural/aniversariantes')).toBe(1)
  })

  it('carrossel de informativos: um por vez, contador, anterior/próximo com volta ao início, sem avanço automático', async () => {
    const backend = criarBackendFalso({ sessao: SUPERVISOR })
    backend.substituir('GET /api/mural/informativos', () => json(200, INFORMATIVOS))
    renderizar('/')

    const carrossel = await screen.findByRole('region', { name: 'Informativos' })
    expect(carrossel).toHaveAttribute('aria-roledescription', 'carrossel')
    const slide = () => within(carrossel).getByRole('group')
    expect(slide()).toHaveAttribute('aria-roledescription', 'slide')
    expect(slide()).toHaveAccessibleName('1 de 3')
    expect(within(carrossel).getByText('1 de 3')).toBeInTheDocument()
    expect(within(slide()).getByRole('heading', { level: 3 })).toHaveTextContent('Parada programada')
    expect(within(slide()).getByText(/Linha 2 parada/).textContent).toBe('Linha 2 parada.\nRetorno às 14h.')
    expect(within(slide()).queryByRole('img')).not.toBeInTheDocument()
    const u = userEvent.setup()

    await u.click(within(carrossel).getByRole('button', { name: 'Próximo informativo' }))
    expect(slide()).toHaveAccessibleName('2 de 3')
    expect(within(slide()).getByRole('img', { name: 'Sala de treinamento' })).toHaveAttribute('src', '/api/informativos/imagens/x')

    await u.click(within(carrossel).getByRole('button', { name: 'Próximo informativo' }))
    expect(slide().querySelector('img')).toHaveAttribute('alt', '') // sem descrição: decorativa

    await u.click(within(carrossel).getByRole('button', { name: 'Próximo informativo' }))
    expect(slide()).toHaveAccessibleName('1 de 3')
    await u.click(within(carrossel).getByRole('button', { name: 'Informativo anterior' }))
    expect(slide()).toHaveAccessibleName('3 de 3')
  })
})
