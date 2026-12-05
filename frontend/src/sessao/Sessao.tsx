import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { consultarSessao, entrar, renovarTokenCsrf, sair, trocarSenha, type UsuarioAutenticado } from '../api/autenticacao'
import { ErroApi } from '../api/cliente'
import { CHAVE_SESSAO } from './consultas'

/** Por que a sessão terminou, para a tela de entrada explicar o que aconteceu. */
export type MotivoDeSaida = 'saiu' | 'expirada' | null

interface ContextoDeSessao {
  motivo: MotivoDeSaida
  /** Login concluído (com a troca obrigatória de senha, se havia) e comunicados ainda não apresentados. */
  comunicadosPendentes: boolean
  comunicadosApresentados: () => void
  iniciar: (usuario: UsuarioAutenticado) => Promise<void>
  encerrar: (motivo: Exclude<MotivoDeSaida, null>) => Promise<void>
}

const Contexto = createContext<ContextoDeSessao | null>(null)

export function ProvedorDeSessao({ children }: { children: ReactNode }) {
  const consultas = useQueryClient()
  const [motivo, setMotivo] = useState<MotivoDeSaida>(null)
  // Só em memória: atualizar a página ou abrir outra aba não é um login novo e não apresenta os comunicados de novo.
  const [comunicadosPendentes, setComunicadosPendentes] = useState(false)
  // Último usuário conhecido: permite perceber quando uma sessão que existia deixou de existir (expirou).
  const ultimoUsuario = useRef<UsuarioAutenticado | null>(null)

  /**
   * Troca de sessão: cancela as consultas em andamento (uma resposta antiga que chegue depois é descartada), remove
   * todas as consultas privadas do cache e grava o novo estado da sessão na própria consulta de sessão, que a tela
   * observa (por isso ela é substituída, e não apagada).
   */
  const substituirSessao = useCallback(
    async (usuario: UsuarioAutenticado | null) => {
      ultimoUsuario.current = usuario
      await consultas.cancelQueries()
      consultas.removeQueries({ predicate: (consulta) => consulta.queryKey[0] !== CHAVE_SESSAO[0] })
      consultas.setQueryData(CHAVE_SESSAO, usuario)
    },
    [consultas],
  )

  const iniciar = useCallback(
    async (usuario: UsuarioAutenticado) => {
      setMotivo(null)
      // Com a troca obrigatória pendente, os comunicados esperam a troca (que chama iniciar de novo).
      setComunicadosPendentes(!usuario.trocaDeSenhaObrigatoria)
      await substituirSessao(usuario)
    },
    [substituirSessao],
  )

  const encerrar = useCallback(
    async (novoMotivo: Exclude<MotivoDeSaida, null>) => {
      setMotivo(novoMotivo)
      setComunicadosPendentes(false)
      await substituirSessao(null)
    },
    [substituirSessao],
  )

  // Sessão que existia e passou a responder 401 (ex.: expirou no servidor): limpa o cache e avisa.
  useEffect(
    () =>
      consultas.getQueryCache().subscribe((evento) => {
        if (evento.type !== 'updated' || evento.action.type !== 'success') return
        if (evento.query.queryKey[0] !== CHAVE_SESSAO[0]) return
        const atual = (evento.query.state.data as UsuarioAutenticado | null | undefined) ?? null
        if (ultimoUsuario.current && atual === null) {
          ultimoUsuario.current = null
          setMotivo('expirada')
          void consultas.cancelQueries()
          consultas.removeQueries({ predicate: (q) => q.queryKey[0] !== CHAVE_SESSAO[0] })
        } else if (atual) {
          ultimoUsuario.current = atual
        }
      }),
    [consultas],
  )

  const comunicadosApresentados = useCallback(() => setComunicadosPendentes(false), [])
  const valor = useMemo(
    () => ({ motivo, comunicadosPendentes, comunicadosApresentados, iniciar, encerrar }),
    [motivo, comunicadosPendentes, comunicadosApresentados, iniciar, encerrar],
  )
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

function useContextoDeSessao(): ContextoDeSessao {
  const contexto = useContext(Contexto)
  if (!contexto) throw new Error('useSessao fora do ProvedorDeSessao')
  return contexto
}

/** Situação da sessão (GET /api/auth/eu): usuário, null (sem sessão) ou erro de indisponibilidade. */
export function useSessao() {
  return useQuery({ queryKey: CHAVE_SESSAO, queryFn: ({ signal }) => consultarSessao(signal) })
}

export function useMotivoDeSaida(): MotivoDeSaida {
  return useContextoDeSessao().motivo
}

/** Comunicados de entrada: pendentes logo depois de um login concluído na interface (inclusive a troca de senha). */
export function useComunicadosDaEntrada() {
  const { comunicadosPendentes, comunicadosApresentados } = useContextoDeSessao()
  return { pendentes: comunicadosPendentes, apresentados: comunicadosApresentados }
}

/** Login: nunca repetido automaticamente. Em falha de CSRF, só obtém um token novo para a próxima tentativa. */
export function useEntrar() {
  const { iniciar } = useContextoDeSessao()
  return useMutation({
    mutationKey: ['entrar'],
    // As credenciais ficam nas variáveis da operação: ela é descartada assim que deixa de ser usada.
    gcTime: 0,
    mutationFn: ({ usuario, senha }: { usuario: string; senha: string }) => entrar(usuario, senha),
    onSuccess: (usuario) => iniciar(usuario),
    onError: (erro) => {
      if (erro instanceof ErroApi && erro.tipo === 'csrf') void renovarTokenCsrf().catch(() => undefined)
    },
  })
}

/**
 * Logout. Só confirma a saída quando o servidor confirma (204) ou quando a sessão já não existia (401, tratada
 * como expirada). Outras falhas mantêm a sessão e são informadas.
 */
export function useSair() {
  const { encerrar } = useContextoDeSessao()
  return useMutation({
    mutationKey: ['sair'],
    mutationFn: sair,
    onSuccess: () => encerrar('saiu'),
    onError: (erro) => {
      if (erro instanceof ErroApi && erro.tipo === 'nao-autenticado') return encerrar('expirada')
      if (erro instanceof ErroApi && erro.tipo === 'csrf') void renovarTokenCsrf().catch(() => undefined)
      return undefined
    },
  })
}

/**
 * Troca da própria senha (obrigatória no primeiro acesso). No sucesso, grava a sessão devolvida pela API, que já vem
 * com as roles: a área autenticada aparece no lugar da tela de troca. Nunca repetida automaticamente.
 */
export function useTrocarSenha() {
  const { iniciar } = useContextoDeSessao()
  return useMutation({
    mutationKey: ['trocar-senha'],
    gcTime: 0, // as senhas ficam nas variáveis da operação: descartadas assim que deixam de ser usadas
    mutationFn: ({ senhaAtual, novaSenha }: { senhaAtual: string; novaSenha: string }) => trocarSenha(senhaAtual, novaSenha),
    onSuccess: (usuario) => iniciar(usuario),
    onError: (erro) => {
      if (erro instanceof ErroApi && erro.tipo === 'csrf') void renovarTokenCsrf().catch(() => undefined)
    },
  })
}
