import estilos from './Marca.module.css'

/** Marca do sistema: quadradinho laranja (identidade Polyblu) e o nome. Variante "clara" para fundo grafite. */
export function Marca({ variante = 'escura' }: { variante?: 'escura' | 'clara' }) {
  return (
    <span className={`${estilos.marca} ${variante === 'clara' ? estilos.clara : ''}`}>
      <span className={estilos.quadradinho} aria-hidden="true" />
      Polyline
    </span>
  )
}
