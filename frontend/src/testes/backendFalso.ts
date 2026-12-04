import { vi } from 'vitest'
import type { UsuarioAutenticado } from '../api/autenticacao'
import { TITULO_FALHA_CSRF } from '../api/cliente'

export const PADRAO = { tipo: 'padrao' } as const
export const SUPERVISOR: UsuarioAutenticado = { usuario: 'supervisor', roles: ['Supervisor'], trocaDeSenhaObrigatoria: false, imagem: PADRAO }
/** Mural sem aniversariantes nem informativos (padrão das rotas do mural, que toda tela inicial consulta). */
export const MURAL_VAZIO = { mes: 12, dia: 3, apresentarModal: false, aniversariantes: [] }
export const SENHA_CORRETA = 'senha-dos-testes-123'

/** `corpo`: o JSON enviado já interpretado, ou o próprio FormData dos envios de arquivo. */
type Requisicao = { metodo: string; caminho: string; cabecalhos: Headers; corpo: unknown; signal: AbortSignal | null | undefined }
type Manipulador = (r: Requisicao) => Response | Promise<Response>

export const json = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
  })

export const problema = (status: number, title: string, detail = 'detalhe') => json(status, { type: 'about:blank', title, status, detail })

function gravarCookieCsrf(valor: string | null) {
  document.cookie = valor === null ? 'XSRF-TOKEN=; Max-Age=0; path=/' : `XSRF-TOKEN=${valor}; path=/`
}

/**
 * Backend falso com estado, que reproduz o contrato /api/auth: token CSRF em cookie conferido contra o cabeçalho
 * X-XSRF-TOKEN, troca do token no login, cookie apagado no logout e as mesmas respostas 401/403/503 da API real.
 * Manipuladores podem ser substituídos por rota para simular falhas.
 */
export function criarBackendFalso(opcoes: { sessao?: UsuarioAutenticado | null } = {}) {
  const estado = { sessao: opcoes.sessao ?? null, csrf: null as string | null, sequencia: 0 }
  const chamadas: Requisicao[] = []
  gravarCookieCsrf(null)

  function novoToken() {
    estado.csrf = `token-${++estado.sequencia}`
    gravarCookieCsrf(estado.csrf)
    return estado.csrf
  }
  const csrfValido = (r: Requisicao) => estado.csrf !== null && r.cabecalhos.get('X-XSRF-TOKEN') === estado.csrf

  const padrao: Record<string, Manipulador> = {
    'GET /api/auth/csrf': () => json(200, { cabecalho: 'X-XSRF-TOKEN', token: novoToken() }),
    'GET /api/auth/eu': () => (estado.sessao ? json(200, estado.sessao) : problema(401, 'Não autenticado')),
    'POST /api/auth/login': (r) => {
      if (!csrfValido(r)) return problema(403, TITULO_FALHA_CSRF)
      const { usuario, senha } = r.corpo as { usuario: string; senha: string }
      if (usuario !== SUPERVISOR.usuario || senha !== SENHA_CORRETA) return problema(401, 'Não autenticado', 'Usuário ou senha incorretos.')
      estado.sessao = SUPERVISOR
      novoToken()
      return json(200, SUPERVISOR)
    },
    'POST /api/auth/logout': (r) => {
      if (!csrfValido(r)) return problema(403, TITULO_FALHA_CSRF)
      if (!estado.sessao) return problema(401, 'Não autenticado')
      estado.sessao = null
      estado.csrf = null
      gravarCookieCsrf(null)
      return new Response(null, { status: 204 })
    },
    // Como na API, sem sessão as rotas privadas respondem 401.
    'GET /api/mural/aniversariantes': () => (estado.sessao ? json(200, MURAL_VAZIO) : problema(401, 'Não autenticado')),
    'POST /api/mural/aniversariantes/apresentacao': () => (estado.sessao ? new Response(null, { status: 204 }) : problema(401, 'Não autenticado')),
    'GET /api/mural/informativos': () => (estado.sessao ? json(200, []) : problema(401, 'Não autenticado')),
  }
  const substitutos = new Map<string, Manipulador>()

  const fetchFalso = vi.fn(async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const caminho = typeof entrada === 'string' ? entrada : entrada.toString()
    const metodo = init?.method ?? 'GET'
    const requisicao: Requisicao = {
      metodo,
      caminho,
      cabecalhos: new Headers(init?.headers),
      corpo: typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body instanceof FormData ? init.body : undefined,
      signal: init?.signal,
    }
    chamadas.push(requisicao)
    const chave = `${metodo} ${caminho}`
    const manipulador = substitutos.get(chave) ?? padrao[chave]
    if (!manipulador) throw new Error(`Rota não simulada: ${chave}`)
    return manipulador(requisicao)
  })
  vi.stubGlobal('fetch', fetchFalso)

  return {
    estado,
    chamadas,
    rotas: () => chamadas.map((c) => `${c.metodo} ${c.caminho}`),
    quantas: (rota: string) => chamadas.filter((c) => `${c.metodo} ${c.caminho}` === rota).length,
    substituir: (rota: string, manipulador: Manipulador) => substitutos.set(rota, manipulador),
    restaurar: (rota: string) => substitutos.delete(rota),
    gravarCookieCsrf,
  }
}

/** Promessa controlada pelo teste. */
export function adiada<T>() {
  let resolver!: (valor: T) => void
  const promessa = new Promise<T>((r) => {
    resolver = r
  })
  return { promessa, resolver }
}
