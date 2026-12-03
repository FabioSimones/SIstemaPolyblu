import { useState } from 'react'
import type { Modulo } from './estrutura'
import { ListaDeFuncoes } from './Listas'
import estilos from './MenuLateral.module.css'

/**
 * Menu lateral do módulo (só no computador; no celular as funções ficam no painel do cabeçalho). Recolhido, vira
 * uma faixa de ícones e o conteúdo ocupa a largura liberada. Sem animação de largura: a troca é imediata.
 */
export function MenuLateral({ modulo }: { modulo: Modulo }) {
  const [recolhido, setRecolhido] = useState(false)
  const rotulo = recolhido ? 'Expandir menu' : 'Recolher menu'
  return (
    <aside className={estilos.lateral} data-recolhido={recolhido}>
      <ListaDeFuncoes modulo={modulo} recolhido={recolhido} />
      {/* O nome diz a ação ("Recolher"/"Expandir") e também é a etiqueta visível na faixa; sem aria-expanded, que
          contradiria o nome ("Expandir menu, expandido"). */}
      <button type="button" className={estilos.recolher} onClick={() => setRecolhido((valor) => !valor)}>
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
          <path d="M3.5 3.5v13 M14 6l-4 4 4 4" />
        </svg>
        <span className={estilos.rotulo}>{rotulo}</span>
      </button>
    </aside>
  )
}
