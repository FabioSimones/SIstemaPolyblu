import { QueryCache, QueryClient, MutationCache } from '@tanstack/react-query'
import { ErroApi } from '../api/cliente'

export const CHAVE_SESSAO = ['sessao'] as const

/**
 * Cliente de consultas. Nada é repetido automaticamente (retry: false). Se qualquer consulta ou operação privada
 * receber 401, a sessão é marcada como encerrada (o Provedor de sessão trata isso como "sessão expirada").
 */
export function criarClienteDeConsultas(): QueryClient {
  const cliente: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (erro, consulta) => {
        if (erro instanceof ErroApi && erro.tipo === 'nao-autenticado' && consulta.queryKey[0] !== CHAVE_SESSAO[0]) {
          cliente.setQueryData(CHAVE_SESSAO, null)
        }
      },
    }),
    mutationCache: new MutationCache({
      onError: (erro, _variaveis, _contexto, mutacao) => {
        const chave = mutacao.options.mutationKey?.[0]
        if (erro instanceof ErroApi && erro.tipo === 'nao-autenticado' && chave !== 'entrar' && chave !== 'sair') {
          cliente.setQueryData(CHAVE_SESSAO, null)
        }
      },
    }),
    defaultOptions: {
      queries: { retry: false, staleTime: 0, refetchOnWindowFocus: true, gcTime: 5 * 60_000 },
      mutations: { retry: false },
    },
  })
  return cliente
}
