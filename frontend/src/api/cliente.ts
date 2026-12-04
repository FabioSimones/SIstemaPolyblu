// Cliente HTTP único da interface: mesma origem (/api), cookies de sessão do navegador e proteção CSRF
// conforme o contrato /api/auth (OpenAPI do backend). Nenhum dado de sessão é guardado pela interface.

export type TipoDeErro =
  | 'credenciais' // login recusado (usuário ou senha incorretos, conta bloqueada)
  | 'nao-autenticado' // sem sessão válida (sessão expirada ou encerrada)
  | 'permissao' // sessão válida, sem permissão para o recurso
  | 'csrf' // token CSRF ausente ou inválido
  | 'validacao' // corpo recusado pela API
  | 'nao-encontrado' // registro inexistente (ou fora do alcance de quem pediu)
  | 'conflito' // registro alterado por outra pessoa, valor em uso ou regra que impede a ação
  | 'indisponivel' // API ou rede fora do ar, ou erro do servidor
  | 'inesperado'

/** Erro de campo de uma recusa prevista pela API (FalhaDeNegocio): texto fixo do servidor, em português. */
export interface ErroDeCampo {
  campo: string | null
  mensagem: string
}

export class ErroApi extends Error {
  readonly tipo: TipoDeErro
  readonly status: number | null
  readonly erros: ErroDeCampo[]

  constructor(tipo: TipoDeErro, status: number | null, mensagem: string, erros: ErroDeCampo[] = []) {
    super(mensagem)
    this.name = 'ErroApi'
    this.tipo = tipo
    this.status = status
    this.erros = erros
  }

  /** Mensagem do campo informado, se a API apontou erro nele. */
  doCampo(campo: string): string | undefined {
    return this.erros.find((e) => e.campo === campo)?.mensagem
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
  'nao-encontrado': 'O registro não foi encontrado. Volte à lista e abra de novo.',
  conflito: 'O registro mudou enquanto você trabalhava. Atualize e confira antes de salvar de novo.',
  indisponivel: 'Não foi possível falar com o servidor. Verifique a conexão e tente de novo.',
  inesperado: 'Ocorreu um erro inesperado. Tente de novo.',
}

interface Problema {
  title?: string
  detail?: string
  erros?: unknown
}

/** Lista "erros" das recusas previstas (FalhaDeNegocio); qualquer outro formato é ignorado. */
function errosDoProblema(problema: Problema): ErroDeCampo[] {
  if (!Array.isArray(problema.erros)) return []
  return problema.erros.filter(
    (e): e is ErroDeCampo =>
      typeof e === 'object' && e !== null && typeof (e as ErroDeCampo).mensagem === 'string' && ((e as ErroDeCampo).campo === null || typeof (e as ErroDeCampo).campo === 'string'),
  )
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
  if (status === 400 || status === 413) return 'validacao' // 413: arquivo acima do limite de envio
  if (status === 404) return 'nao-encontrado'
  if (status === 409) return 'conflito'
  if (status >= 500) return 'indisponivel'
  return 'inesperado'
}

interface Opcoes {
  metodo?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  /** Objeto enviado como JSON, ou FormData (multipart; o navegador define o Content-Type com o separador). */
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
  if (opcoes.corpo instanceof FormData) {
    init.body = opcoes.corpo
  } else if (opcoes.corpo !== undefined) {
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
  // Nada da resposta é mostrado sem tratamento: a mensagem é a da interface, exceto nas recusas previstas pela API
  // (lista "erros" da FalhaDeNegocio), cujos textos são fixos no servidor e nunca repetem o que foi enviado. O React
  // os exibe como texto.
  const erros = tipo === 'nao-autenticado' || tipo === 'csrf' ? [] : errosDoProblema(problema)
  throw new ErroApi(tipo, resposta.status, erros[0]?.mensagem ?? MENSAGENS[tipo], erros)
}

/** Resposta obrigatória: corpo vazio onde a API sempre devolve algo é erro inesperado. */
export async function exigir<T>(promessa: Promise<T | undefined>): Promise<T> {
  const valor = await promessa
  if (valor === undefined) throw new ErroApi('inesperado', null, 'Resposta vazia do servidor.')
  return valor
}
