import { ErroApi, obterTokenCsrf, requisicao } from './cliente'
import type { Imagem } from './conta'

/** Resposta de POST /api/auth/login e GET /api/auth/eu. */
export interface UsuarioAutenticado {
  usuario: string
  /** Vazia enquanto a troca de senha for obrigatória. */
  roles: string[]
  /** Senha temporária: a sessão só pode trocar a senha (a API recusa os módulos). */
  trocaDeSenhaObrigatoria: boolean
  /** Imagem da própria conta (padrão, avatar ou foto). */
  imagem: Imagem
}

/** Usuário da sessão atual, ou null se não houver sessão (401). Outros erros (indisponibilidade etc.) sobem. */
export async function consultarSessao(signal?: AbortSignal): Promise<UsuarioAutenticado | null> {
  try {
    const usuario = await requisicao<UsuarioAutenticado>('/api/auth/eu', { signal })
    return usuario ?? null
  } catch (erro) {
    if (erro instanceof ErroApi && erro.tipo === 'nao-autenticado') return null
    throw erro
  }
}

export async function entrar(usuario: string, senha: string): Promise<UsuarioAutenticado> {
  const resposta = await requisicao<UsuarioAutenticado>('/api/auth/login', {
    metodo: 'POST',
    corpo: { usuario, senha },
    contexto: 'login',
  })
  if (!resposta) throw new ErroApi('inesperado', null, 'Resposta vazia do login.')
  return resposta
}

export async function sair(): Promise<void> {
  await requisicao<void>('/api/auth/logout', { metodo: 'POST' })
}

/** Depois de uma falha de CSRF, obtém um token novo para a próxima tentativa (sem repetir a anterior). */
export async function renovarTokenCsrf(): Promise<void> {
  await obterTokenCsrf()
}

/** Troca a própria senha (também a troca obrigatória do primeiro acesso). Devolve a sessão atualizada. */
export async function trocarSenha(senhaAtual: string, novaSenha: string): Promise<UsuarioAutenticado> {
  const resposta = await requisicao<UsuarioAutenticado>('/api/auth/senha', { metodo: 'POST', corpo: { senhaAtual, novaSenha } })
  if (!resposta) throw new ErroApi('inesperado', null, 'Resposta vazia da troca de senha.')
  return resposta
}
