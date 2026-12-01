import type { MouseEvent, ReactNode } from 'react'
import { Link } from 'react-router'
import { Marca } from './Marca'
import estilos from './Moldura.module.css'

type Props = {
  /** Antes da marca (botão de menu do celular). */
  inicio?: ReactNode
  /** Navegação entre módulos. Com ela, a moldura ocupa a largura toda e a marca leva à área de trabalho. */
  navegacao?: ReactNode
  /** À direita (controle de conta). */
  direita?: ReactNode
  /** Menu lateral à esquerda do conteúdo. */
  lateral?: ReactNode
  children: ReactNode
}

/**
 * Moldura das telas internas: cabeçalho com a marca e, à direita, o controle de conta. Nas telas da área autenticada,
 * também a navegação por módulos e, dentro de um módulo, o menu lateral. Telas simples (verificação, servidor
 * indisponível, página não encontrada) usam só a marca e o conteúdo centralizado.
 */
export function Moldura({ inicio, navegacao, direita, lateral, children }: Props) {
  const larga = Boolean(navegacao)
  function pularParaConteudo(evento: MouseEvent<HTMLAnchorElement>) {
    evento.preventDefault()
    document.getElementById('conteudo')?.focus()
  }
  return (
    <div className={estilos.moldura} data-larga={larga}>
      {larga && (
        <a href="#conteudo" className={estilos.pular} onClick={pularParaConteudo}>
          Ir para o conteúdo
        </a>
      )}
      {/* data-cabecalho: as notificações começam abaixo deste cabeçalho (Notificacoes.module.css). */}
      <header className={estilos.cabecalho} data-cabecalho>
        <div className={estilos.faixa}>
          {inicio}
          {larga ? (
            <Link to="/" className={estilos.linkMarca} aria-label="Polyline, área de trabalho">
              <Marca />
            </Link>
          ) : (
            <Marca />
          )}
          {import.meta.env.DEV && <span className={estilos.ambiente}>Desenvolvimento</span>}
          {navegacao}
          {direita && <div className={estilos.direita}>{direita}</div>}
        </div>
      </header>
      <div className={estilos.corpo}>
        {lateral}
        <main id="conteudo" tabIndex={-1} className={estilos.conteudo}>
          {children}
        </main>
      </div>
    </div>
  )
}
