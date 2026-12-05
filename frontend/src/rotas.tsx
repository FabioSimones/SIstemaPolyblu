import { Navigate, type RouteObject } from 'react-router'
import { PERFIS_DOS_INFORMATIVOS } from './api/informativos'
import { FUNCOES_LAMINACAO } from './navegacao/estrutura'
import { PaginaImagemDoPerfil } from './paginas/conta/PaginaImagemDoPerfil'
import { PaginaInformativo, PaginaNovoInformativo } from './paginas/informativos/PaginaInformativo'
import { PaginaInformativos } from './paginas/informativos/PaginaInformativos'
import { PaginaMural } from './paginas/mural/PaginaMural'
import { PaginaEntrar } from './paginas/PaginaEntrar'
import { PaginaFuncao } from './paginas/PaginaFuncao'
import { PaginaNaoEncontrada } from './paginas/PaginaNaoEncontrada'
import { RotaProtegida } from './paginas/RotaProtegida'
import { SoPara, SoParaGestores } from './paginas/usuarios/comum'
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
      // Mural: página inicial de todos os perfis.
      { index: true, element: <PaginaMural /> },
      // Imagem da própria conta: qualquer perfil.
      { path: 'conta/imagem', element: <PaginaImagemDoPerfil /> },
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
          {
            // Informativos do mural: Admin, Gerente e Supervisor.
            path: 'informativos',
            element: <SoPara perfis={PERFIS_DOS_INFORMATIVOS} explicacao="Os informativos do mural são só para Admin, Gerente e Supervisor." />,
            children: [
              { index: true, element: <PaginaInformativos /> },
              { path: 'novo', element: <PaginaNovoInformativo /> },
              { path: ':id', element: <PaginaInformativo /> },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <PaginaNaoEncontrada /> },
]
