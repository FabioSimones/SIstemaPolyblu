import { Navigate, type RouteObject } from 'react-router'
import { FUNCOES_LAMINACAO } from './navegacao/estrutura'
import { PaginaEntrar } from './paginas/PaginaEntrar'
import { PaginaFuncao } from './paginas/PaginaFuncao'
import { PaginaInicio } from './paginas/PaginaInicio'
import { PaginaNaoEncontrada } from './paginas/PaginaNaoEncontrada'
import { RotaProtegida } from './paginas/RotaProtegida'
import { SoParaGestores } from './paginas/usuarios/comum'
import { PaginaNovoUsuario } from './paginas/usuarios/PaginaNovoUsuario'
import { PaginaUsuario } from './paginas/usuarios/PaginaUsuario'
import { PaginaUsuarios } from './paginas/usuarios/PaginaUsuarios'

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
      {
        // Administração: só Admin, Gerente e Supervisor (a API confere cada conta e cada perfil pela hierarquia).
        path: 'administracao',
        element: <SoParaGestores />,
        children: [
          { index: true, element: <Navigate to="usuarios" replace /> },
          { path: 'usuarios', element: <PaginaUsuarios /> },
          { path: 'usuarios/novo', element: <PaginaNovoUsuario /> },
          { path: 'usuarios/:id', element: <PaginaUsuario /> },
        ],
      },
    ],
  },
  { path: '*', element: <PaginaNaoEncontrada /> },
]
