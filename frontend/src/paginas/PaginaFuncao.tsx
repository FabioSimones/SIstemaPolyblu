import { useLayoutEffect, useRef } from 'react'
import type { Funcao } from '../navegacao/estrutura'
import inicio from './PaginaInicio.module.css'

/**
 * Página de uma função da Laminação ainda não implementada: diz o que ela vai fazer e que ainda não está disponível,
 * sem dados fictícios. O título recebe o foco a cada troca de página (anúncio para o leitor de tela).
 */
export function PaginaFuncao({ funcao }: { funcao: Funcao }) {
  const refTitulo = useRef<HTMLHeadingElement>(null)

  useLayoutEffect(() => {
    document.title = `${funcao.rotulo} — Laminação — Polyline`
    refTitulo.current?.focus()
  }, [funcao])

  return (
    <div className={inicio.area}>
      <h1 ref={refTitulo} tabIndex={-1} className={inicio.titulo}>
        {funcao.rotulo}
      </h1>
      <p className={inicio.texto}>{funcao.descricao}</p>
      <p className={inicio.vazio}>Esta função ainda não está disponível nesta versão do sistema. Nenhum dado é exibido ou gravado aqui.</p>
    </div>
  )
}
