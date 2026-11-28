import type { InputHTMLAttributes, Ref } from 'react'
import estilos from './Campo.module.css'

type Props = InputHTMLAttributes<HTMLInputElement> & {
  id: string
  rotulo: string
  erro?: string | undefined
  /** Ids de outros elementos que também descrevem o campo (por exemplo, o alerta de falha do envio). */
  descritoPor?: string | undefined
  ref?: Ref<HTMLInputElement>
}

/** Campo de formulário com rótulo e erro associados (aria-invalid e aria-describedby). */
export function Campo({ id, rotulo, erro, descritoPor, className, ...resto }: Props) {
  const idErro = `${id}-erro`
  const descricao = [erro ? idErro : null, descritoPor ?? null].filter(Boolean).join(' ') || undefined
  return (
    <div className={[estilos.campo, className].filter(Boolean).join(' ')}>
      <label htmlFor={id} className={estilos.rotulo}>
        {rotulo}
      </label>
      {erro && (
        <p id={idErro} className={estilos.erro}>
          <span className="visualmente-oculto">Erro:</span> {erro}
        </p>
      )}
      <input
        {...resto}
        id={id}
        className={estilos.entrada}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descricao}
      />
    </div>
  )
}
