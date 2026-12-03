import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Botao } from './Botao'
import estilos from './Confirmacao.module.css'

type Props = {
  aberta: boolean
  titulo: string
  children: ReactNode
  rotuloConfirmar: string
  textoConfirmando: string
  confirmando: boolean
  aoConfirmar: () => void
  aoCancelar: () => void
}

/**
 * Confirmação de ação com consequência (por exemplo, "Inativar"): <dialog> modal, que bloqueia o fundo, fecha com Esc e
 * devolve o foco a quem abriu. O foco começa em "Cancelar": confirmar exige escolha explícita.
 */
export function Confirmacao({ aberta, titulo, children, rotuloConfirmar, textoConfirmando, confirmando, aoConfirmar, aoCancelar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const cancelar = useRef<HTMLButtonElement>(null)
  const idTitulo = useId()
  const idTexto = useId()

  useEffect(() => {
    const d = dialogo.current
    if (!d) return
    if (aberta && !d.open) {
      d.showModal()
      cancelar.current?.focus()
    } else if (!aberta && d.open) {
      d.close()
    }
  }, [aberta])

  return (
    <dialog
      ref={dialogo}
      className={estilos.dialogo}
      aria-labelledby={idTitulo}
      aria-describedby={idTexto}
      onClose={() => aberta && aoCancelar()}
      onCancel={(e) => {
        if (confirmando) e.preventDefault() // não fecha no meio do envio
      }}
    >
      <h2 id={idTitulo} className={estilos.titulo}>
        {titulo}
      </h2>
      <div id={idTexto} className={estilos.texto}>
        {children}
      </div>
      <div className={estilos.acoes}>
        <Botao ref={cancelar} type="button" variante="secundario" onClick={() => !confirmando && aoCancelar()} aria-disabled={confirmando || undefined}>
          Cancelar
        </Botao>
        <Botao type="button" carregando={confirmando} textoCarregando={textoConfirmando} onClick={aoConfirmar}>
          {rotuloConfirmar}
        </Botao>
      </div>
    </dialog>
  )
}
