import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import type { UsuarioAutenticado } from '../../api/autenticacao'
import type { Informativo } from '../../api/informativos'
import { PADRAO, SUPERVISOR, criarBackendFalso, json } from '../../testes/backendFalso'
import { renderizar } from '../../testes/renderizar'

afterEach(() => {
  document.cookie = 'XSRF-TOKEN=; Max-Age=0; path=/'
})

const GERENTE: UsuarioAutenticado = { usuario: 'gerente', roles: ['Gerente'], trocaDeSenhaObrigatoria: false, imagem: PADRAO }
const titulo = (nome: string) => screen.findByRole('heading', { level: 1, name: nome })
const funcoesDaAdministracao = () =>
  screen.getAllByRole('navigation', { name: 'Funções da Administração' }).find((n) => !n.closest('dialog'))!
const recusa = (status: number, erros: { campo: string | null; mensagem: string }[]) => json(status, { title: 'Recusa', status, detail: 'x', erros })

const informativo = (dados: Partial<Informativo> = {}): Informativo => ({
  id: 4,
  titulo: 'Parada programada',
  texto: 'Linha 2 parada.',
  inicio: '2026-12-03',
  termino: '2026-12-10',
  ordem: 1,
  publicado: false,
  situacao: 'Rascunho',
  imagem: null,
  descricaoDaImagem: null,
  versao: 1,
  ...dados,
})

describe('Administração → Informativos', () => {
  it('Supervisor vê Informativos no menu e abre a lista (incluído em 2026-12-04)', async () => {
    const backend = criarBackendFalso({ sessao: SUPERVISOR })
    backend.substituir('GET /api/informativos', () => json(200, [informativo()]))
    renderizar('/administracao/informativos')
    expect(await titulo('Informativos')).toHaveFocus()
    expect(within(funcoesDaAdministracao()).getAllByRole('link').map((l) => l.textContent)).toEqual(['Usuários', 'Informativos'])
    expect(await screen.findByRole('link', { name: 'Parada programada' })).toBeInTheDocument()
  })

  it('Operador e Ajudante, no acesso direto, recebem "Acesso negado" sem chamar a API', async () => {
    for (const role of ['Operador', 'Ajudante']) {
      const backend = criarBackendFalso({ sessao: { usuario: role.toLowerCase(), roles: [role], trocaDeSenhaObrigatoria: false, imagem: PADRAO } })
      const { unmount } = renderizar('/administracao/informativos/novo')
      expect(await titulo('Acesso negado')).toHaveFocus()
      expect(screen.queryByRole('link', { name: 'Informativos' })).not.toBeInTheDocument()
      expect(backend.rotas().filter((r) => r.includes('/api/informativos'))).toEqual([])
      unmount()
    }
  })

  it('falha ao carregar: 404 sem "Tentar de novo" e com "Voltar à lista"; erro do servidor na lista com ele e saída para o mural', async () => {
    const backend = criarBackendFalso({ sessao: GERENTE })
    backend.substituir('GET /api/informativos/99', () => recusa(404, [{ campo: null, mensagem: 'Informativo não encontrado.' }]))
    const { unmount } = renderizar('/administracao/informativos/99')
    expect(await screen.findByText('Informativo não encontrado.')).toBeInTheDocument()
    let alerta = within(screen.getByRole('alert'))
    expect(alerta.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()
    expect(alerta.getByRole('link', { name: 'Voltar à lista' })).toHaveAttribute('href', '/administracao/informativos')
    unmount()

    backend.substituir('GET /api/informativos', () => json(503, { title: 'Indisponível', status: 503, detail: 'x' }))
    renderizar('/administracao/informativos')
    expect(await screen.findByText('Não foi possível falar com o servidor. Verifique a conexão e tente de novo.')).toBeInTheDocument()
    alerta = within(screen.getByRole('alert'))
    expect(alerta.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument()
    expect(alerta.queryByRole('link', { name: 'Voltar à lista' })).not.toBeInTheDocument()
    expect(alerta.getByRole('link', { name: 'Voltar ao mural' })).toHaveAttribute('href', '/')
  })

  it('Gerente vê a entrada no menu e a lista com período, ordem e situação em texto', async () => {
    const backend = criarBackendFalso({ sessao: GERENTE })
    backend.substituir('GET /api/informativos', () =>
      json(200, [informativo(), informativo({ id: 5, titulo: 'Inventário', situacao: 'Vigente', publicado: true, ordem: 2, inicio: '2026-12-01', termino: '2027-01-05' })]),
    )
    renderizar('/administracao/informativos')
    expect(await titulo('Informativos')).toHaveFocus()
    expect(within(funcoesDaAdministracao()).getByRole('link', { name: 'Informativos' })).toHaveAttribute('aria-current', 'page')

    const linhas = (await screen.findAllByRole('row')).slice(1)
    expect(within(linhas[0]!).getByRole('link', { name: 'Parada programada' })).toHaveAttribute('href', '/administracao/informativos/4')
    expect(linhas[0]).toHaveTextContent('03/12/2026 a 10/12/2026')
    expect(linhas[0]).toHaveTextContent('Rascunho')
    expect(linhas[1]).toHaveTextContent('01/12/2026 a 05/01/2027')
    expect(linhas[1]).toHaveTextContent('Vigente')
  })

  it('cadastro: confere antes de enviar, mostra o erro do servidor no campo e, salvo, abre o informativo', async () => {
    const backend = criarBackendFalso({ sessao: GERENTE })
    let criado = informativo()
    backend.substituir('POST /api/informativos', (r) => {
      const corpo = r.corpo as Informativo
      if (corpo.titulo === 'x') return recusa(400, [{ campo: 'titulo', mensagem: 'O título já existe neste período.' }])
      criado = informativo({ ...corpo, id: 9 })
      return json(201, criado)
    })
    backend.substituir('GET /api/informativos/9', () => json(200, criado))
    const { roteador } = renderizar('/administracao/informativos/novo')
    await titulo('Novo informativo')
    const u = userEvent.setup({ delay: null })

    await u.click(screen.getByRole('button', { name: 'Salvar rascunho' }))
    expect(screen.getByText('Informe o título.')).toBeInTheDocument()
    expect(screen.getByText('Informe o texto.')).toBeInTheDocument()
    expect(screen.getByText('Informe a data de início.')).toBeInTheDocument()
    expect(screen.getByLabelText('Título')).toHaveFocus()
    expect(screen.getByLabelText('Título')).toHaveAccessibleDescription('Erro: Informe o título.')
    expect(screen.getByLabelText('Ordem')).toHaveValue(1)

    await u.type(screen.getByLabelText('Título'), 'x')
    await u.type(screen.getByLabelText('Texto'), 'Linha 2 parada.{Enter}Retorno às 14h.')
    await u.type(screen.getByLabelText('Início'), '2026-12-10')
    await u.type(screen.getByLabelText('Término'), '2026-12-03')
    await u.click(screen.getByRole('button', { name: 'Salvar rascunho' }))
    expect(screen.getByText('O término não pode ser antes do início.')).toBeInTheDocument()
    expect(screen.getByLabelText('Término')).toHaveFocus()
    expect(backend.quantas('POST /api/informativos')).toBe(0)

    await u.clear(screen.getByLabelText('Término'))
    await u.type(screen.getByLabelText('Término'), '2026-12-20')
    await u.click(screen.getByRole('button', { name: 'Salvar rascunho' }))
    expect(await screen.findByText('O título já existe neste período.')).toBeInTheDocument()
    expect(screen.getByLabelText('Título')).toHaveFocus()

    await u.clear(screen.getByLabelText('Título'))
    await u.type(screen.getByLabelText('Título'), 'Parada programada')
    await u.type(screen.getByLabelText('Descrição da imagem (opcional)'), '  ')
    await u.click(screen.getByRole('button', { name: 'Salvar rascunho' }))

    expect(await titulo('Parada programada')).toBeInTheDocument()
    expect(roteador.state.location.pathname).toBe('/administracao/informativos/9')
    expect(backend.chamadas.filter((c) => c.metodo === 'POST' && c.caminho === '/api/informativos').at(-1)!.corpo).toEqual({
      titulo: 'Parada programada',
      texto: 'Linha 2 parada.\nRetorno às 14h.',
      inicio: '2026-12-10',
      termino: '2026-12-20',
      ordem: 1,
      descricaoDaImagem: null,
    })
    expect(screen.getByText('Informativo salvo como rascunho.')).toBeInTheDocument()
  }, 15_000) // muitos campos digitados no jsdom

  it('publicar pede confirmação e envia a versão; 409 ao salvar é explicado e a tela recarrega', async () => {
    const backend = criarBackendFalso({ sessao: GERENTE })
    let atual = informativo()
    backend.substituir('GET /api/informativos/4', () => json(200, atual))
    backend.substituir('PUT /api/informativos/4/publicacao', (r) => {
      const { publicado, versao } = r.corpo as { publicado: boolean; versao: number }
      atual = informativo({ publicado, versao: versao + 1, situacao: 'Vigente' })
      return json(200, atual)
    })
    backend.substituir('PUT /api/informativos/4', () => {
      atual = informativo({ titulo: 'Título de outra pessoa', versao: 3, publicado: true, situacao: 'Vigente' })
      return recusa(409, [{ campo: null, mensagem: 'Outra pessoa alterou este informativo.' }])
    })
    renderizar('/administracao/informativos/4')
    await titulo('Parada programada')
    const u = userEvent.setup()
    expect(screen.getByText(/Rascunho: não aparece no mural/)).toBeInTheDocument()

    await u.click(screen.getByRole('button', { name: 'Publicar' }))
    const confirmacao = screen.getByRole('dialog', { name: 'Publicar este informativo?' })
    expect(confirmacao).toHaveTextContent('de 03/12/2026 a 10/12/2026')
    await u.click(within(confirmacao).getByRole('button', { name: 'Publicar' }))
    expect(await screen.findByText('Informativo publicado.')).toBeInTheDocument()
    expect(backend.chamadas.find((c) => c.caminho === '/api/informativos/4/publicacao')!.corpo).toEqual({ publicado: true, versao: 1 })
    expect(screen.getByRole('button', { name: 'Retirar do mural' })).toBeInTheDocument()

    await u.clear(screen.getByLabelText('Título'))
    await u.type(screen.getByLabelText('Título'), 'Meu título')
    await u.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    expect(await screen.findByText(/Outra pessoa alterou este informativo enquanto você trabalhava/)).toBeInTheDocument()
    expect(backend.chamadas.find((c) => c.metodo === 'PUT' && c.caminho === '/api/informativos/4')!.corpo).toMatchObject({ titulo: 'Meu título', versao: 2 })
    expect(await titulo('Título de outra pessoa')).toBeInTheDocument()
    expect(screen.getByLabelText('Título')).toHaveValue('Título de outra pessoa')
  }, 15_000)
})
