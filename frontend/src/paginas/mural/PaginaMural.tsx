import { useLayoutEffect, useRef } from 'react'
import inicio from '../PaginaInicio.module.css'
import { Aniversariantes } from './Aniversariantes'
import { Informativos } from './Informativos'
import estilos from './Mural.module.css'

/**
 * Mural: página inicial de todos os perfis depois do login e da troca obrigatória de senha. Informativos à esquerda e
 * aniversariantes do mês à direita (uma coluna abaixo de 64 rem). Cada seção carrega e falha sozinha. Os módulos
 * ficam na navegação.
 */
export function PaginaMural() {
  const refTitulo = useRef<HTMLHeadingElement>(null)

  useLayoutEffect(() => {
    document.title = 'Mural — Polyline'
    refTitulo.current?.focus() // anuncia a troca de tela depois do login
  }, [])

  return (
    <div className={estilos.mural}>
      <h1 ref={refTitulo} tabIndex={-1} className={inicio.titulo}>
        Mural
      </h1>
      <div className={estilos.colunas}>
        <Informativos />
        <Aniversariantes />
      </div>
    </div>
  )
}
