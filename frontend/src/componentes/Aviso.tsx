import type { ReactNode, Ref } from 'react'
import estilos from './Aviso.module.css'

type Props = {
  id?: string
  tipo: 'erro' | 'sucesso' | 'informacao'
  titulo?: string
  children: ReactNode
  ref?: Ref<HTMLDivElement>
}

/**
 * Mensagem de resultado. Erro usa role="alert" (anunciado de imediato) e sempre traz texto, nunca só cor.
 * Sucesso e informação usam role="status".
 */
export function Aviso({ id, tipo, titulo, children, ref }: Props) {
  return (
    <div id={id} ref={ref} tabIndex={-1} role={tipo === 'erro' ? 'alert' : 'status'} className={`${estilos.aviso} ${estilos[tipo]}`}>
      {titulo && <strong className={estilos.titulo}>{titulo}</strong>}
      <span>{children}</span>
    </div>
  )
}
