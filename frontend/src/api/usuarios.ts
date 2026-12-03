import { ErroApi, requisicao } from './cliente'

/**
 * Conta na lista da administração (GET /api/usuarios). Senhas nunca vêm na resposta; nascimento e contatos também não
 * (só no detalhe). `nomeCompleto` nulo: conta anterior, sem dados pessoais.
 */
export interface Usuario {
  id: number
  usuario: string
  nomeCompleto: string | null
  perfis: string[]
  situacao: 'Ativo' | 'Inativo'
  trocaDeSenhaPendente: boolean
  versao: number
  criadoEm: string
}

/** Dados pessoais da conta: nulo = não informado; `versao` 0 = nunca informados. Data no formato AAAA-MM-DD. */
export interface DadosPessoais {
  nomeCompleto: string | null
  apelido: string | null
  dataNascimento: string | null
  email: string | null
  telefone: string | null
  versao: number
}

/** Detalhe da conta (GET /api/usuarios/{id} e respostas das alterações). */
export interface UsuarioDetalhe extends Usuario {
  dadosPessoais: DadosPessoais
}

/** Campos pessoais como digitados no formulário (vazio = não informado). */
export interface CamposPessoais {
  nomeCompleto: string
  apelido: string
  dataNascimento: string
  email: string
  telefone: string
}

export type AcaoDoHistorico =
  | 'CADASTRO'
  | 'ALTERACAO_DO_USUARIO'
  | 'TROCA_DE_PERFIL'
  | 'INATIVACAO'
  | 'REATIVACAO'
  | 'SENHA_TEMPORARIA'
  | 'TROCA_DE_SENHA'
  | 'ALTERACAO_DOS_DADOS_PESSOAIS'

export interface EventoDoUsuario {
  id: number
  ocorridoEm: string
  autor: string
  acao: AcaoDoHistorico
  de: string | null
  para: string | null
}

/** Perfis que entram na administração (a mesma regra da API; a decisão final é sempre do servidor). */
export const PERFIS_GESTORES = ['Admin', 'Gerente', 'Supervisor']

export const podeGerenciarUsuarios = (roles: string[]) => roles.some((r) => PERFIS_GESTORES.includes(r))

async function exigir<T>(promessa: Promise<T | undefined>): Promise<T> {
  const valor = await promessa
  if (valor === undefined) throw new ErroApi('inesperado', null, 'Resposta vazia do servidor.')
  return valor
}

export const listarUsuarios = (signal?: AbortSignal) => exigir(requisicao<Usuario[]>('/api/usuarios', { signal }))

export const perfisAtribuiveis = (signal?: AbortSignal) => exigir(requisicao<string[]>('/api/usuarios/perfis-atribuiveis', { signal }))

export const obterUsuario = (id: string, signal?: AbortSignal) =>
  exigir(requisicao<UsuarioDetalhe>(`/api/usuarios/${encodeURIComponent(id)}`, { signal }))

export const historicoDoUsuario = (id: string, signal?: AbortSignal) =>
  exigir(requisicao<EventoDoUsuario[]>(`/api/usuarios/${encodeURIComponent(id)}/eventos`, { signal }))

export const cadastrarUsuario = (dados: { usuario: string; perfil: string; senhaTemporaria: string } & CamposPessoais) =>
  exigir(requisicao<UsuarioDetalhe>('/api/usuarios', { metodo: 'POST', corpo: dados }))

/** Dados pessoais com a versão própria deles: não encerra as sessões da conta. */
export const alterarDadosPessoais = (id: number, dados: CamposPessoais, versao: number) =>
  exigir(requisicao<UsuarioDetalhe>(`/api/usuarios/${id}/dados-pessoais`, { metodo: 'PUT', corpo: { ...dados, versao } }))

export const alterarNomeDeUsuario = (id: number, usuario: string, versao: number) =>
  exigir(requisicao<UsuarioDetalhe>(`/api/usuarios/${id}`, { metodo: 'PUT', corpo: { usuario, versao } }))

export const alterarPerfil = (id: number, perfil: string, versao: number) =>
  exigir(requisicao<UsuarioDetalhe>(`/api/usuarios/${id}/perfil`, { metodo: 'PUT', corpo: { perfil, versao } }))

export const alterarSituacao = (id: number, situacao: 'Ativo' | 'Inativo', versao: number) =>
  exigir(requisicao<UsuarioDetalhe>(`/api/usuarios/${id}/situacao`, { metodo: 'PUT', corpo: { situacao, versao } }))

export const definirSenhaTemporaria = (id: number, senhaTemporaria: string, versao: number) =>
  exigir(requisicao<UsuarioDetalhe>(`/api/usuarios/${id}/senha-temporaria`, { metodo: 'PUT', corpo: { senhaTemporaria, versao } }))
