import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { RouterProvider, type createBrowserRouter } from 'react-router'
import { ProvedorDeSessao } from './sessao/Sessao'

type Roteador = ReturnType<typeof createBrowserRouter>

export function Aplicacao({ consultas, roteador }: { consultas: QueryClient; roteador: Roteador }) {
  return (
    <QueryClientProvider client={consultas}>
      <ProvedorDeSessao>
        <RouterProvider router={roteador} />
      </ProvedorDeSessao>
    </QueryClientProvider>
  )
}
