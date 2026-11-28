// Cliente HTTP único da interface: mesma origem (/api), cookies de sessão do navegador e proteção CSRF
// conforme o contrato /api/auth (OpenAPI do backend). Nenhum dado de sessão é guardado pela interface.

export type TipoDeErro =
  | 'credenciais' // login recusado (usuário ou senha incorretos, conta bloqueada)
  | 'nao-autenticado' // sem sessão válida (sessão expirada ou encerrada)
  | 'permissao' // sessão válida, sem permissão para o recurso
  | 'csrf' // token CSRF ausente ou inválido
  | 'validacao' // corpo recusado pela API
  | 'indisponivel' // API ou rede fora do ar, ou erro do servidor
  | 'inesperado'

export class ErroApi extends Error {
  readonly tipo: TipoDeErro
  readonly status: number | null

  constructor(tipo: TipoDeErro, status: number | null, mensagem: string) {
    super(mensagem)
    this.name = 'ErroApi'
    this.tipo = tipo
    this.status = status
  }
}

/** Título fixo do 403 de CSRF no contrato do backend (ConfiguracaoSeguranca). */
export const TITULO_FALHA_CSRF = 'Token CSRF ausente ou inválido'
export const COOKIE_CSRF = 'XSRF-TOKEN'
export const CABECALHO_CSRF = 'X-XSRF-TOKEN'

export const MENSAGENS: Record<TipoDeErro, string> = {
  credenciais: 'Usuário ou senha incorretos. Confira e tente de novo.',
  'nao-autenticado': 'Sua sessão expirou. Entre de novo para continuar.',
  permissao: 'Seu usuário não tem permissão para esta ação.',
  csrf: 'A proteção desta página expirou. Tente de novo.',
  validacao: 'Confira os dados informados e tente de novo.',
  indisponivel: 'Não foi possível falar com o servidor. Verifique a conexão e tente de novo.',
  inesperado: 'Ocorreu um erro inesperado. Tente de novo.',
}

interface Problema {
  title?: string
  detail?: string
}

export function lerCookie(nome: string): string | null {
  for (const parte of document.cookie.split(';')) {
    const [chave, ...valor] = parte.trim().split('=')
    if (chave === nome) {
      try {
        const texto = decodeURIComponent(valor.join('='))
        return texto === '' ? null : texto
      } catch {
        return null // cookie malformado: tratado como ausente (um token novo será obtido)
      }
    }
  }
  return null
}

/** Classifica a resposta de erro conforme o contrato documentado (401, 403 de CSRF ou de permissão, 400, 5xx). */
export function classificar(status: number, problema: Problema, contexto: 'login' | 'geral'): TipoDeErro {
  if (status === 401) return contexto === 'login' ? 'credenciais' : 'nao-autenticado'
  if (status === 403) return problema.title === TITULO_FALHA_CSRF ? 'csrf' : 'permissao'
  if (status === 400) return 'validacao'
  if (status >= 500) return 'indisponivel'
  return 'inesperado'
}

interface Opcoes {
  metodo?: 'GET' | 'POST'
  corpo?: unknown
  signal?: AbortSignal | undefined
  contexto?: 'login' | 'geral'
}

function eCancelamento(erro: unknown): boolean {
  return erro instanceof DOMException && erro.name === 'AbortError'
}

async function lerProblema(resposta: Response): Promise<Problema> {
  try {
    return (await resposta.json()) as Problema
  } catch {
    return {}
  }
}

/** GET /api/auth/csrf: grava o cookie XSRF-TOKEN e devolve o mesmo valor. */
export async function obterTokenCsrf(signal?: AbortSignal): Promise<string> {
  const corpo = await requisicao<{ cabecalho: string; token: string }>('/api/auth/csrf', { signal })
  if (!corpo?.token) throw new ErroApi('inesperado', null, MENSAGENS.inesperado)
  return corpo.token
}

/**
 * Requisição à API. Em métodos que alteram estado, envia o token CSRF lido do cookie XSRF-TOKEN; se o cookie não
 * existir (primeiro acesso ou depois do logout, que o apaga), obtém um token novo em GET /api/auth/csrf.
 * Nunca repete a requisição automaticamente.
 */
export async function requisicao<T>(caminho: string, opcoes: Opcoes = {}): Promise<T | undefined> {
  const metodo = opcoes.metodo ?? 'GET'
  const cabecalhos: Record<string, string> = { Accept: 'application/json' }
  if (metodo !== 'GET') {
    cabecalhos[CABECALHO_CSRF] = lerCookie(COOKIE_CSRF) ?? (await obterTokenCsrf(opcoes.signal))
  }
  const init: RequestInit = { method: metodo, headers: cabecalhos, credentials: 'same-origin', cache: 'no-store' }
  if (opcoes.corpo !== undefined) {
    cabecalhos['Content-Type'] = 'application/json'
    init.body = JSON.stringify(opcoes.corpo)
  }
  if (opcoes.signal) init.signal = opcoes.signal

  let resposta: Response
  try {
    resposta = await fetch(caminho, init)
  } catch (erro) {
    if (eCancelamento(erro)) throw erro
    throw new ErroApi('indisponivel', null, MENSAGENS.indisponivel)
  }

  if (resposta.ok) {
    if (resposta.status === 204) return undefined
    return (await resposta.json()) as T
  }
  const problema = await lerProblema(resposta)
  const tipo = classificar(resposta.status, problema, opcoes.contexto ?? 'geral')
  // A mensagem exibida é sempre a da interface: nada da resposta é mostrado sem tratamento.
  throw new ErroApi(tipo, resposta.status, MENSAGENS[tipo])
}
