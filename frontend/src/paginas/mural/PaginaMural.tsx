import { useLayoutEffect, useRef } from 'react'
import inicio from '../PaginaInicio.module.css'
import { Botao } from '../../componentes/Botao'
import { Aniversariantes } from './Aniversariantes'
import { useAbrirComunicados, useComunicados } from './Comunicados'
import { Informativos } from './Informativos'
import estilos from './Mural.module.css'

/**
 * Mural: página inicial de todos os perfis depois do login e da troca obrigatória de senha. Informativos à esquerda e
 * aniversariantes do mês à direita (uma coluna abaixo de 64 rem). Cada seção carrega e falha sozinha. Os módulos
 * ficam na navegação. "Ver comunicados" reabre a modal que aparece depois do login (só quando há comunicados).
 */
export function PaginaMural() {
  const refTitulo = useRef<HTMLHeadingElement>(null)
  const { slides } = useComunicados()
  const abrirComunicados = useAbrirComunicados()

  useLayoutEffect(() => {
    document.title = 'Mural — Polyline'
    refTitulo.current?.focus() // anuncia a troca de tela depois do login
  }, [])

  return (
    <div className={estilos.mural}>
      <div className={estilos.topo}>
        <h1 ref={refTitulo} tabIndex={-1} className={inicio.titulo}>
          Mural
        </h1>
        {slides.length > 0 && (
          <Botao type="button" variante="secundario" aria-haspopup="dialog" onClick={(e) => abrirComunicados(e.detail !== 0)}>
            Ver comunicados
          </Botao>
        )}
      </div>
      <div className={estilos.colunas}>
        <Informativos />
        <Aniversariantes />
      </div>
    </div>
  )
}
