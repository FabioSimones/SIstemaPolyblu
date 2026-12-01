import { useEffect, useId, useRef, useState, type MouseEvent } from 'react'
import { NavLink } from 'react-router'
import { ListaDeFuncoes, ListaDeModulos } from './Listas'
import estilos from './PainelDeNavegacao.module.css'

/**
 * Navegação no celular e no tablet: o botão de menu abre um único painel com os módulos e as funções da Laminação.
 * <dialog> modal: o navegador bloqueia o fundo (inert), fecha com Esc e devolve o foco ao botão. Aqui ficam o
 * fechamento pelo fundo, pelo botão "Fechar menu" e ao escolher uma página.
 */
export function PainelDeNavegacao() {
  const dialogo = useRef<HTMLDialogElement>(null)
  const [aberto, setAberto] = useState(false)
  const [peloTeclado, setPeloTeclado] = useState(false)
  const idTitulo = useId()
  const idDialogo = useId()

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
    dialogo.current?.showModal()
    setAberto(true)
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
        aria-labelledby={idTitulo}
        data-instantaneo={peloTeclado}
        onClick={aoClicar}
        onClose={() => setAberto(false)}
      >
        <div className={estilos.conteudo}>
          <div className={estilos.topo}>
            <h2 id={idTitulo} className={estilos.titulo}>
              Menu
            </h2>
            <button type="button" className={estilos.fechar} onClick={() => dialogo.current?.close()}>
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
                <path d="M4.5 4.5l9 9 M13.5 4.5l-9 9" />
              </svg>
              <span className="visualmente-oculto">Fechar menu</span>
            </button>
          </div>
          <NavLink to="/" end className={estilos.inicio ?? ''}>
            Área de trabalho
          </NavLink>
          <section className={estilos.secao}>
            <h3 className={estilos.subtitulo}>Módulos</h3>
            <ListaDeModulos variante="painel" />
          </section>
          <section className={estilos.secao}>
            <h3 className={estilos.subtitulo}>Laminação</h3>
            <ListaDeFuncoes />
          </section>
        </div>
      </dialog>
    </>
  )
}
