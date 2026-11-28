import type { ButtonHTMLAttributes, MouseEvent, ReactNode } from 'react'
import estilos from './Botao.module.css'

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'> & {
  variante?: 'primario' | 'secundario'
  /** Enquanto true: mostra textoCarregando, marca aria-busy e ignora cliques (sem perder o foco). */
  carregando?: boolean
  textoCarregando?: string
  children: ReactNode
}

/**
 * Botão compartilhado. O primário é grafite com o detalhe laranja (quadradinho com seta), como no site da Polyblu.
 * No máximo um primário por tela. Durante o envio usa aria-disabled em vez de disabled, para o foco não se perder.
 */
export function Botao({ variante = 'primario', carregando = false, textoCarregando, children, className, onClick, ...resto }: Props) {
  function aoClicar(evento: MouseEvent<HTMLButtonElement>) {
    if (carregando) {
      evento.preventDefault()
      return
    }
    onClick?.(evento)
  }
  return (
    <button
      {...resto}
      className={[estilos.botao, estilos[variante], className].filter(Boolean).join(' ')}
      aria-disabled={carregando || undefined}
      aria-busy={carregando || undefined}
      onClick={aoClicar}
    >
      <span>{carregando && textoCarregando ? textoCarregando : children}</span>
      {variante === 'primario' && (
        <span className={estilos.quadradinho} aria-hidden="true">
          <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
            <path d="M3 7H11M11 7L7 3M11 7L7 11" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      )}
    </button>
  )
}
