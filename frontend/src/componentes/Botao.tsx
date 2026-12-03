import type { ButtonHTMLAttributes, MouseEvent, ReactNode, Ref } from 'react'
import estilos from './Botao.module.css'

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'> & {
  variante?: 'primario' | 'secundario'
  /** Enquanto true: mostra textoCarregando, marca aria-busy e ignora cliques (sem perder o foco). */
  carregando?: boolean
  textoCarregando?: string
  children: ReactNode
  ref?: Ref<HTMLButtonElement>
}

/**
 * Botão compartilhado, em pílula. O primário é grafite com o detalhe laranja (círculo com seta), como no site da
 * Polyblu; no máximo um por tela. Durante o envio usa aria-disabled em vez de disabled, para o foco não se perder.
 */
export function Botao({ variante = 'primario', carregando = false, textoCarregando, children, className, onClick, ...resto }: Props) {
  function aoClicar(evento: MouseEvent<HTMLButtonElement>) {
    if (carregando) {
      evento.preventDefault()
      return
    }
    onClick?.(evento)
  }
  const mostrarEnvio = carregando && Boolean(textoCarregando)
  return (
    <button
      {...resto}
      className={[estilos.botao, estilos[variante], className].filter(Boolean).join(' ')}
      aria-disabled={carregando || undefined}
      aria-busy={carregando || undefined}
      onClick={aoClicar}
    >
      {/* Os dois textos ocupam o mesmo lugar: a largura não muda ao trocar para o texto de envio. */}
      <span className={estilos.rotulo}>
        <span aria-hidden={mostrarEnvio || undefined}>{children}</span>
        {textoCarregando && <span aria-hidden={!mostrarEnvio || undefined}>{textoCarregando}</span>}
      </span>
      {variante === 'primario' && (
        <span className={estilos.detalhe} aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M3 7H11M11 7L7 3M11 7L7 11" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      )}
    </button>
  )
}
