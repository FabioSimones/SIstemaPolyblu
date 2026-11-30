import type { ReactNode } from 'react'
import { Marca } from './Marca'
import estilos from './Moldura.module.css'

/**
 * Moldura das telas internas: cabeçalho com a marca e, à direita, o controle de conta.
 * PROVISÓRIA: a estrutura A ("Mesa de controle") ou B ("Ficha técnica") continua em avaliação; esta moldura não
 * antecipa nenhuma das duas (sem trilho, sem menus de módulos).
 */
export function Moldura({ direita, children }: { direita?: ReactNode; children: ReactNode }) {
  return (
    <div className={estilos.moldura}>
      {/* data-cabecalho: as notificações começam abaixo deste cabeçalho (Notificacoes.module.css). */}
      <header className={estilos.cabecalho} data-cabecalho>
        <div className={estilos.faixa}>
          <Marca />
          {import.meta.env.DEV && <span className={estilos.ambiente}>Desenvolvimento</span>}
          {direita && <div className={estilos.direita}>{direita}</div>}
        </div>
      </header>
      <main id="conteudo" className={estilos.conteudo}>
        {children}
      </main>
    </div>
  )
}
