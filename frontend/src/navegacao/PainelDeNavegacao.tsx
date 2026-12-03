import { useEffect, useId, useRef, useState, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import type { Modulo } from './estrutura'
import { ListaDeFuncoes, ListaDeModulos, useModuloAtivo } from './Listas'
import estilos from './PainelDeNavegacao.module.css'

/**
 * Navegação no celular e no tablet, em dois níveis no mesmo painel: o principal (Área de trabalho e módulos) e o de um
 * módulo (título, "Voltar aos módulos" e as funções). Abre no módulo da página atual; fora de um módulo, no principal.
 * Só um nível fica no DOM, e a troca é imediata (navegação frequente, sem movimento).
 * <dialog> modal: o navegador bloqueia o fundo (inert), fecha com Esc e devolve o foco ao botão. Aqui ficam o
 * fechamento pelo fundo, pelo botão "Fechar menu" e ao escolher uma página.
 */
export function PainelDeNavegacao() {
  const dialogo = useRef<HTMLDialogElement>(null)
  const fechar = useRef<HTMLButtonElement>(null)
  const [aberto, setAberto] = useState(false)
  const [peloTeclado, setPeloTeclado] = useState(false)
  const idTitulo = useId()
  const idDialogo = useId()
  const idNivel = useId()
  const idModulos = useId()
  const conteudo = useRef<HTMLDivElement>(null)
  const tituloDoNivel = useRef<HTMLHeadingElement>(null)
  const ativo = useModuloAtivo()
  // Módulo explorado no painel (pode não ser o da página atual); sem ele, o nível principal.
  const [explorado, setExplorado] = useState<Modulo>()

  // Janela que passa a largura de computador (tablet girado, janela redimensionada): o painel do celular fecha, já
  // que lá a navegação fica no cabeçalho e no menu lateral.
  useEffect(() => {
    if (!window.matchMedia) return // jsdom (testes de unidade) não implementa
    const computador = window.matchMedia('(min-width: 64rem)')
    const aoMudar = () => {
      if (computador.matches) dialogo.current?.close()
    }
    computador.addEventListener('change', aoMudar)
    return () => computador.removeEventListener('change', aoMudar)
  }, [])

  function abrir(evento: MouseEvent<HTMLButtonElement>) {
    setPeloTeclado(evento.detail === 0) // aberto pelo teclado: sem animação
    // Contexto pela rota: dentro de um módulo (visível para a sessão), abre nas funções dele.
    flushSync(() => setExplorado(ativo?.grupos ? ativo : undefined))
    dialogo.current?.showModal()
    // Com conteúdo maior que a tela, o navegador daria o foco à área de rolagem do painel: vai direto ao "Fechar menu".
    fechar.current?.focus()
    setAberto(true)
  }

  /** Troca o nível; o nível anterior sai do DOM, então o foco vai para o novo conteúdo logo depois da troca. */
  function trocarNivel(modulo: Modulo | undefined) {
    const anterior = explorado
    flushSync(() => setExplorado(modulo))
    if (conteudo.current) conteudo.current.scrollTop = 0
    if (modulo) tituloDoNivel.current?.focus()
    else if (anterior) [...(dialogo.current?.querySelectorAll<HTMLElement>('[data-modulo]') ?? [])].find((b) => b.dataset.modulo === anterior.nome)?.focus()
  }

  function aoClicar(evento: MouseEvent<HTMLDialogElement>) {
    // O conteúdo ocupa o painel todo: clique no próprio <dialog> é clique no fundo. Link escolhido também fecha.
    if (evento.target === evento.currentTarget || (evento.target as Element).closest('a')) dialogo.current?.close()
  }

  return (
    <>
      <button
        type="button"
        className={estilos.abrir}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-controls={idDialogo}
        onClick={abrir}
      >
        <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
          <path d="M4 6.5h14 M4 11h14 M4 15.5h14" />
        </svg>
        <span className="visualmente-oculto">Abrir menu</span>
      </button>
      <dialog
        ref={dialogo}
        id={idDialogo}
        className={estilos.painel}
        aria-labelledby={`${idTitulo} ${explorado ? idNivel : idModulos}`}
        data-instantaneo={peloTeclado}
        onClick={aoClicar}
        onClose={() => setAberto(false)}
      >
        <div className={estilos.conteudo}>
          <div className={estilos.topo}>
            <h2 id={idTitulo} className={estilos.titulo}>
              Menu
            </h2>
            <button ref={fechar} type="button" className={estilos.fechar} onClick={() => dialogo.current?.close()}>
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
                <path d="M4.5 4.5l9 9 M13.5 4.5l-9 9" />
              </svg>
              <span className="visualmente-oculto">Fechar menu</span>
            </button>
          </div>
          {explorado ? (
            <section className={estilos.secao} aria-labelledby={idNivel}>
              <button type="button" className={estilos.voltar} onClick={() => trocarNivel(undefined)}>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                  <path d="M10 3.5 5.5 8 10 12.5" />
                </svg>
                Voltar aos módulos
              </button>
              <h3 id={idNivel} ref={tituloDoNivel} tabIndex={-1} className={estilos.tituloDoNivel}>
                {explorado.nome}
              </h3>
              <ListaDeFuncoes modulo={explorado} />
            </section>
          ) : (
            <section className={estilos.secao}>
              <h3 id={idModulos} className={estilos.subtitulo}>
                Módulos
              </h3>
              <ListaDeModulos variante="painel" aoEscolher={trocarNivel} />
            </section>
          )}
        </div>
      </dialog>
    </>
  )
}
