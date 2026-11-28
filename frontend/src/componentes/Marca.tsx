import estilos from './Marca.module.css'

/** Marca do sistema: quadradinho laranja (identidade Polyblu) e o nome. */
export function Marca() {
  return (
    <span className={estilos.marca}>
      <span className={estilos.quadradinho} aria-hidden="true" />
      Polyline
    </span>
  )
}
