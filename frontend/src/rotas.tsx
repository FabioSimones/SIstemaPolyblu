import type { RouteObject } from 'react-router'
import { PaginaEntrar } from './paginas/PaginaEntrar'
import { PaginaNaoEncontrada } from './paginas/PaginaNaoEncontrada'
import { RotaProtegida } from './paginas/RotaProtegida'

export const rotas: RouteObject[] = [
  { path: '/entrar', element: <PaginaEntrar /> },
  { path: '/', element: <RotaProtegida /> },
  { path: '*', element: <PaginaNaoEncontrada /> },
]
