import { Navigate, type RouteObject } from 'react-router'
import { FUNCOES_LAMINACAO } from './navegacao/estrutura'
import { PaginaEntrar } from './paginas/PaginaEntrar'
import { PaginaFuncao } from './paginas/PaginaFuncao'
import { PaginaInicio } from './paginas/PaginaInicio'
import { PaginaNaoEncontrada } from './paginas/PaginaNaoEncontrada'
import { RotaProtegida } from './paginas/RotaProtegida'

export const rotas: RouteObject[] = [
  { path: '/entrar', element: <PaginaEntrar /> },
  {
    // Tudo abaixo de "/" exige sessão (RotaProtegida); sem ela, vai à entrada com o caminho de retorno.
    path: '/',
    element: <RotaProtegida />,
    children: [
      { index: true, element: <PaginaInicio /> },
      {
        path: 'laminacao',
        children: [
          // A Laminação abre pela entrada prioritária.
          { index: true, element: <Navigate to="ordens-de-producao" replace /> },
          ...FUNCOES_LAMINACAO.map((funcao) => ({ path: funcao.caminho, element: <PaginaFuncao funcao={funcao} /> })),
        ],
      },
    ],
  },
  { path: '*', element: <PaginaNaoEncontrada /> },
]
