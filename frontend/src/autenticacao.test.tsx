import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { focusManager } from '@tanstack/react-query'
import { afterEach, describe, expect, it } from 'vitest'
import { TITULO_FALHA_CSRF } from './api/cliente'
import { CHAVE_SESSAO } from './sessao/consultas'
import { SENHA_CORRETA, SUPERVISOR, adiada, criarBackendFalso, json, problema } from './testes/backendFalso'
import { renderizar } from './testes/renderizar'

afterEach(() => {
  document.cookie = 'XSRF-TOKEN=; Max-Age=0; path=/'
})

async function preencherEEnviar(usuario: string, senha: string) {
  const usuarioEl = await screen.findByLabelText('Usuário')
  const u = userEvent.setup()
  await u.clear(usuarioEl)
  if (usuario) await u.type(usuarioEl, usuario)
  if (senha) await u.type(screen.getByLabelText('Senha'), senha)
  await u.click(screen.getByRole('button', { name: 'Entrar' }))
  return u
}

/** Sair como uma pessoa: abre o controle de conta no cabeçalho e aciona "Sair". */
async function sairPeloMenu(u: ReturnType<typeof userEvent.setup>) {
  await u.click(await screen.findByRole('button', { name: /^Conta de / }))
  await u.click(screen.getByRole('button', { name: 'Sair' }))
}

/** Região única das notificações (Sonner): os resultados e erros gerais aparecem nela, não junto aos campos. */
const regiaoDeNotificacoes = () => screen.getByRole('region', { name: 'Notificações (Alt+T)' })
const notificacao = async () => within(regiaoDeNotificacoes()).findByRole('listitem')

async function simularVoltaAJanela() {
  await act(async () => {
    focusManager.setFocused(false)
    focusManager.setFocused(true)
  })
}

describe('login', () => {
  it('válido: obtém o CSRF pelo contrato, envia credenciais com o cabeçalho e mostra usuário e função no controle de conta', async () => {
    const backend = criarBackendFalso()
    renderizar('/')
    await screen.findByRole('heading', { name: 'Entrar' })

    await preencherEEnviar('supervisor', SENHA_CORRETA)

    expect(await screen.findByRole('heading', { name: 'Mural' })).toBeInTheDocument()
    const conta = screen.getByRole('button', { name: 'Conta de supervisor' })
    await userEvent.setup().click(conta)
    expect(screen.getByRole('group', { name: 'Sua conta' })).toHaveTextContent('Função: Supervisor')
    const rotas = backend.rotas()
    expect(rotas.indexOf('GET /api/auth/csrf')).toBeLessThan(rotas.indexOf('POST /api/auth/login'))
    const login = backend.chamadas.find((c) => c.caminho === '/api/auth/login')!
    expect(login.cabecalhos.get('X-XSRF-TOKEN')).toBe('token-1')
    expect(login.corpo).toEqual({ usuario: 'supervisor', senha: SENHA_CORRETA })
  })

  it('inválido: mensagem genérica, senha limpa, foco na senha e nenhuma nova tentativa automática', async () => {
    const backend = criarBackendFalso()
    renderizar('/entrar')

    await preencherEEnviar('supervisor', 'senha-errada')

    expect(await notificacao()).toHaveTextContent('Usuário ou senha incorretos')
    expect(screen.getByLabelText('Senha')).toHaveValue('')
    expect(screen.getByLabelText('Usuário')).toHaveValue('supervisor')
    expect(screen.getByLabelText('Senha')).toHaveFocus()
    expect(backend.quantas('POST /api/auth/login')).toBe(1)
  })

  it('valida os campos antes de enviar, associa os erros e leva o foco ao primeiro campo inválido', async () => {
    const backend = criarBackendFalso()
    renderizar('/entrar')
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: 'Entrar' }))

    const usuario = screen.getByLabelText('Usuário')
    expect(usuario).toHaveAttribute('aria-invalid', 'true')
    expect(usuario).toHaveAccessibleDescription('Erro: Informe o usuário.')
    expect(screen.getByLabelText('Senha')).toHaveAccessibleDescription('Erro: Informe a senha.')
    expect(usuario).toHaveFocus()

    await u.type(usuario, 'supervisor')
    await u.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(screen.getByLabelText('Senha')).toHaveFocus()
    expect(backend.quantas('POST /api/auth/login')).toBe(0)
  })

  it('mostra "Entrando…" e impede envio duplicado enquanto a resposta não chega', async () => {
    const backend = criarBackendFalso()
    const resposta = adiada<Response>()
    backend.substituir('POST /api/auth/login', () => resposta.promessa)
    renderizar('/entrar')

    const u = await preencherEEnviar('supervisor', SENHA_CORRETA)
    const botao = await screen.findByRole('button', { name: 'Entrando…' })
    expect(botao).toHaveAttribute('aria-busy', 'true')
    await u.click(botao)
    await u.type(screen.getByLabelText('Usuário'), '{Enter}')
    expect(backend.quantas('POST /api/auth/login')).toBe(1)

    backend.estado.sessao = SUPERVISOR
    resposta.resolver(json(200, SUPERVISOR))
    expect(await screen.findByRole('heading', { name: 'Mural' })).toBeInTheDocument()
  })

  it('com a API indisponível: mensagem de indisponibilidade, sem nova tentativa automática', async () => {
    const backend = criarBackendFalso()
    backend.substituir('POST /api/auth/login', () => problema(503, 'Serviço indisponível'))
    renderizar('/entrar')

    await preencherEEnviar('supervisor', SENHA_CORRETA)

    expect(await notificacao()).toHaveTextContent('Servidor indisponível')
    expect(screen.getByLabelText('Senha')).toHaveValue('')
    expect(backend.quantas('POST /api/auth/login')).toBe(1)
  })

  it('falha de CSRF: mensagem própria, token renovado pelo contrato e o login não é repetido sozinho', async () => {
    const backend = criarBackendFalso()
    renderizar('/entrar')
    await screen.findByRole('heading', { name: 'Entrar' })
    backend.gravarCookieCsrf('token-que-o-servidor-nao-conhece')

    const u = await preencherEEnviar('supervisor', SENHA_CORRETA)

    expect(await notificacao()).toHaveTextContent('Proteção da página expirada')
    await waitFor(() => expect(backend.quantas('GET /api/auth/csrf')).toBe(1))
    expect(backend.quantas('POST /api/auth/login')).toBe(1)

    // Nova tentativa, feita pela pessoa: usa o token renovado e entra.
    await u.type(screen.getByLabelText('Senha'), SENHA_CORRETA)
    await u.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByRole('heading', { name: 'Mural' })).toBeInTheDocument()
    expect(backend.quantas('POST /api/auth/login')).toBe(2)
    // O erro da tentativa anterior não acompanha a pessoa para dentro da área autenticada.
    await waitFor(() => expect(within(regiaoDeNotificacoes()).queryAllByRole('listitem')).toHaveLength(0))
  })

  it('só volta para caminhos internos depois do login (B12 a B14, parte da interface)', async () => {
    criarBackendFalso()
    const { roteador } = renderizar('/entrar?retorno=' + encodeURIComponent('//exemplo.com/perfis'))
    await preencherEEnviar('supervisor', SENHA_CORRETA)
    await screen.findByRole('heading', { name: 'Mural' })
    expect(roteador.state.location.pathname).toBe('/')
  })
})

describe('sessão', () => {
  it('é preservada ao atualizar a página: com sessão válida, abre direto a área autenticada', async () => {
    const backend = criarBackendFalso({ sessao: SUPERVISOR })
    renderizar('/')
    expect(await screen.findByRole('heading', { name: 'Mural' })).toBeInTheDocument()
    expect(backend.quantas('POST /api/auth/login')).toBe(0)
  })

  it('acesso anônimo à área protegida leva à tela de entrada', async () => {
    criarBackendFalso()
    const { roteador } = renderizar('/')
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    expect(roteador.state.location.pathname).toBe('/entrar')
    // A ausência esperada de sessão ao abrir a entrada não é erro: nenhuma notificação.
    expect(within(regiaoDeNotificacoes()).queryByRole('listitem')).not.toBeInTheDocument()
  })

  it('expirada no servidor: volta à tela de entrada com aviso e o cache privado é limpo', async () => {
    const backend = criarBackendFalso({ sessao: SUPERVISOR })
    const { consultas } = renderizar('/')
    await screen.findByRole('heading', { name: 'Mural' })
    consultas.setQueryData(['privado', 'lista'], ['dado privado']) // simula dados de um módulo futuro

    backend.estado.sessao = null // a sessão expira no servidor
    await simularVoltaAJanela()

    expect(await screen.findByText('Sua sessão expirou. Entre de novo para continuar.')).toBeInTheDocument()
    expect(consultas.getQueryData(CHAVE_SESSAO)).toBeNull()
    expect(consultas.getQueryData(['privado', 'lista'])).toBeUndefined()
    // Nenhum dado privado fica no cache (consultas do mural refeitas no instante da saída só guardam o 401).
    expect(consultas.getQueryCache().getAll().filter((q) => q.state.data !== undefined).map((q) => q.queryKey[0])).toEqual(['sessao'])
  })

  it('falha passageira ao revalidar a sessão (ex.: ao voltar à janela) mantém a área autenticada', async () => {
    const backend = criarBackendFalso({ sessao: SUPERVISOR })
    renderizar('/')
    await screen.findByRole('heading', { name: 'Mural' })

    backend.substituir('GET /api/auth/eu', () => problema(503, 'Serviço indisponível'))
    await simularVoltaAJanela()
    await waitFor(() => expect(backend.quantas('GET /api/auth/eu')).toBeGreaterThanOrEqual(2))

    expect(screen.getByRole('heading', { name: 'Mural' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Servidor indisponível' })).not.toBeInTheDocument()
  })

  it('API indisponível na verificação inicial: informa e permite tentar de novo, sem mandar para o login', async () => {
    const backend = criarBackendFalso({ sessao: SUPERVISOR })
    backend.substituir('GET /api/auth/eu', () => {
      throw new TypeError('Failed to fetch')
    })
    const { roteador } = renderizar('/')

    expect(await screen.findByRole('heading', { name: 'Servidor indisponível' })).toHaveFocus()
    expect(roteador.state.location.pathname).toBe('/')

    backend.restaurar('GET /api/auth/eu')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('heading', { name: 'Mural' })).toBeInTheDocument()
  })
})

describe('logout', () => {
  it('envia o CSRF atual, limpa o cache, confirma a saída e o acesso posterior exige login', async () => {
    const backend = criarBackendFalso()
    const { consultas, roteador } = renderizar('/entrar')
    const u = await preencherEEnviar('supervisor', SENHA_CORRETA)
    await screen.findByRole('heading', { name: 'Mural' })

    consultas.setQueryData(['privado', 'lista'], ['dado privado']) // simula dados de um módulo futuro
    await sairPeloMenu(u)

    expect(await screen.findByText('Você saiu do Polyline.')).toBeInTheDocument()
    expect(within(regiaoDeNotificacoes()).getAllByRole('listitem')).toHaveLength(1) // anunciada uma vez
    expect(consultas.getQueryData(['privado', 'lista'])).toBeUndefined()
    const logout = backend.chamadas.find((c) => c.caminho === '/api/auth/logout')!
    expect(logout.cabecalhos.get('X-XSRF-TOKEN')).toBe('token-2') // o token emitido no login
    expect(consultas.getQueryData(CHAVE_SESSAO)).toBeNull()

    await act(() => roteador.navigate('/'))
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    expect(roteador.state.location.pathname).toBe('/entrar')
  })

  it('sem cookie CSRF (o logout o apaga), o novo login obtém um token novo em GET /api/auth/csrf antes de enviar', async () => {
    const backend = criarBackendFalso()
    renderizar('/entrar')
    const u = await preencherEEnviar('supervisor', SENHA_CORRETA)
    await screen.findByRole('heading', { name: 'Mural' })
    await sairPeloMenu(u)
    await screen.findByText('Você saiu do Polyline.')
    const antes = backend.quantas('GET /api/auth/csrf')

    await preencherEEnviar('supervisor', SENHA_CORRETA)

    await screen.findByRole('heading', { name: 'Mural' })
    expect(backend.quantas('GET /api/auth/csrf')).toBe(antes + 1)
  })

  it('se falhar, mantém a sessão, informa e não diz que saiu', async () => {
    const backend = criarBackendFalso({ sessao: SUPERVISOR })
    backend.substituir('POST /api/auth/logout', () => problema(503, 'Serviço indisponível'))
    renderizar('/')
    await screen.findByRole('heading', { name: 'Mural' })

    await sairPeloMenu(userEvent.setup())

    const aviso = await notificacao()
    expect(aviso).toHaveTextContent('Não foi possível sair')
    expect(aviso).toHaveTextContent('Sua sessão continua aberta.')
    // O controle de conta fecha (o painel aberto cobriria a notificação) e o foco vai para o título.
    expect(screen.getByRole('button', { name: 'Conta de supervisor' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('heading', { name: 'Mural' })).toHaveFocus()
    expect(screen.getByRole('heading', { name: 'Mural' })).toBeInTheDocument()
    expect(screen.queryByText('Você saiu do Polyline.')).not.toBeInTheDocument()
  })

  it('com a sessão já expirada (401), leva à tela de entrada com o aviso de expiração', async () => {
    const backend = criarBackendFalso({ sessao: SUPERVISOR })
    renderizar('/')
    await screen.findByRole('heading', { name: 'Mural' })
    backend.estado.sessao = null
    backend.gravarCookieCsrf('token-9')
    backend.estado.csrf = 'token-9'

    await sairPeloMenu(userEvent.setup())

    expect(await screen.findByText('Sua sessão expirou. Entre de novo para continuar.')).toBeInTheDocument()
  })

  it('uma resposta antiga de /eu que chega depois do logout não repopula a interface', async () => {
    const backend = criarBackendFalso({ sessao: SUPERVISOR })
    const { consultas } = renderizar('/')
    await screen.findByRole('heading', { name: 'Mural' })
    backend.gravarCookieCsrf('token-5')
    backend.estado.csrf = 'token-5'

    // Uma verificação de sessão fica pendurada (e ignora o cancelamento)...
    const atrasada = adiada<Response>()
    backend.substituir('GET /api/auth/eu', () => atrasada.promessa)
    await simularVoltaAJanela()
    // ...enquanto a pessoa sai.
    backend.restaurar('GET /api/auth/eu')
    await sairPeloMenu(userEvent.setup())
    await screen.findByText('Você saiu do Polyline.')

    // A resposta antiga chega, com o usuário: não pode reabrir a área nem voltar ao cache.
    await act(async () => atrasada.resolver(json(200, SUPERVISOR)))
    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    expect(consultas.getQueryData(CHAVE_SESSAO)).toBeNull()
  })

  it('uma consulta privada que responde depois do logout não volta ao cache', async () => {
    criarBackendFalso({ sessao: SUPERVISOR })
    const { consultas } = renderizar('/')
    await screen.findByRole('heading', { name: 'Mural' })
    document.cookie = 'XSRF-TOKEN=token-x; path=/'

    // Consulta privada em andamento (ex.: lista de um módulo futuro), que ignora o cancelamento.
    const atrasada = adiada<string[]>()
    void consultas.prefetchQuery({ queryKey: ['privado', 'lista'], queryFn: () => atrasada.promessa })

    const backend = criarBackendFalso({ sessao: SUPERVISOR }) // mesmo estado; registra o logout
    backend.estado.csrf = 'token-x'
    await sairPeloMenu(userEvent.setup())
    await screen.findByText('Você saiu do Polyline.')

    await act(async () => atrasada.resolver(['dado privado antigo']))
    expect(consultas.getQueryData(['privado', 'lista'])).toBeUndefined()
  })
})

describe('erros da API', () => {
  it('distingue credenciais, sessão expirada, permissão, CSRF, validação e indisponibilidade', async () => {
    const { classificar } = await import('./api/cliente')
    expect(classificar(401, {}, 'login')).toBe('credenciais')
    expect(classificar(401, {}, 'geral')).toBe('nao-autenticado')
    expect(classificar(403, { title: 'Acesso negado' }, 'geral')).toBe('permissao')
    expect(classificar(403, { title: TITULO_FALHA_CSRF }, 'geral')).toBe('csrf')
    expect(classificar(400, {}, 'login')).toBe('validacao')
    expect(classificar(503, {}, 'geral')).toBe('indisponivel')
  })
})

describe('controle de conta', () => {
  it('abre e fecha pelo botão, informa aria-expanded e mostra usuário e função', async () => {
    criarBackendFalso({ sessao: SUPERVISOR })
    renderizar('/')
    const u = userEvent.setup()
    const conta = await screen.findByRole('button', { name: 'Conta de supervisor' })
    expect(conta).toHaveAttribute('aria-expanded', 'false')

    await u.click(conta)
    expect(conta).toHaveAttribute('aria-expanded', 'true')
    const painel = screen.getByRole('group', { name: 'Sua conta' })
    expect(painel).toHaveTextContent('Conectado como')
    expect(painel).toHaveTextContent('Função: Supervisor')

    await u.click(conta)
    expect(conta).toHaveAttribute('aria-expanded', 'false')
  })

  it('Esc fecha e devolve o foco ao botão; clique fora também fecha', async () => {
    criarBackendFalso({ sessao: SUPERVISOR })
    renderizar('/')
    const u = userEvent.setup()
    const conta = await screen.findByRole('button', { name: 'Conta de supervisor' })

    await u.click(conta)
    await u.tab() // foco entra no painel (link "Imagem do perfil", depois o botão Sair)
    expect(screen.getByRole('link', { name: 'Imagem do perfil' })).toHaveFocus()
    await u.tab()
    expect(screen.getByRole('button', { name: 'Sair' })).toHaveFocus()
    await u.keyboard('{Escape}')
    expect(conta).toHaveAttribute('aria-expanded', 'false')
    expect(conta).toHaveFocus()

    await u.click(conta)
    await u.click(screen.getByRole('heading', { name: 'Mural' }))
    expect(conta).toHaveAttribute('aria-expanded', 'false')
  })
})

