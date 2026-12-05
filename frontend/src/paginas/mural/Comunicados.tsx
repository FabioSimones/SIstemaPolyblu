import { useQuery } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type ReactNode } from 'react'
import {
  CHAVE_ANIVERSARIANTES,
  CHAVE_INFORMATIVOS_DO_MURAL,
  aniversariantesDoMes,
  informativosDoMural,
  type Aniversariante,
  type InformativoDoMural,
} from '../../api/mural'
import { Retrato } from '../../componentes/Retrato'
import { useComunicadosDaEntrada } from '../../sessao/Sessao'
import estilos from './Comunicados.module.css'
import { CorpoDoInformativo } from './Informativos'
import mural from './Mural.module.css'

/** Tempo de cada comunicado com o avanço automático ligado. */
export const INTERVALO_DOS_COMUNICADOS = 5000

type Slide = { tipo: 'aniversario'; pessoas: Aniversariante[] } | { tipo: 'informativo'; informativo: InformativoDoMural }

/**
 * Slides dos comunicados: os aniversariantes de hoje juntos num slide (quando houver; calculados pela data de
 * nascimento, nada é cadastrado) e depois os informativos vigentes, na ordem de exibição que vem do servidor. Mesmas
 * consultas das seções do mural (cache compartilhado). `prontos`: as duas responderam (com sucesso ou falha).
 */
export function useComunicados(ativo = true) {
  const aniversariantes = useQuery({ queryKey: CHAVE_ANIVERSARIANTES, queryFn: ({ signal }) => aniversariantesDoMes(signal), enabled: ativo })
  const informativos = useQuery({ queryKey: CHAVE_INFORMATIVOS_DO_MURAL, queryFn: ({ signal }) => informativosDoMural(signal), enabled: ativo })
  const hoje = aniversariantes.data?.aniversariantes.filter((a) => a.hoje) ?? []
  const slides: Slide[] = [
    ...(hoje.length > 0 ? [{ tipo: 'aniversario' as const, pessoas: hoje }] : []),
    ...(informativos.data ?? []).map((informativo) => ({ tipo: 'informativo' as const, informativo })),
  ]
  return { prontos: !aniversariantes.isPending && !informativos.isPending, slides }
}

const AbrirComunicados = createContext<((comPonteiro: boolean) => void) | null>(null)

/** Abre a modal de comunicados (botão do mural). `comPonteiro`: entrada curta; pelo teclado, imediata. */
export function useAbrirComunicados() {
  const abrir = useContext(AbrirComunicados)
  if (!abrir) throw new Error('useAbrirComunicados fora do ProvedorDeComunicados')
  return abrir
}

/**
 * Comunicados de entrada: depois de um login concluído na interface (e da troca obrigatória de senha, se havia),
 * abre uma vez a modal central, sobre conteúdo, cabeçalho e menus. Sem comunicados, não abre. Atualizar a página ou
 * navegar não é login novo. O mural reabre a modal pelo botão "Ver comunicados".
 */
export function ProvedorDeComunicados({ children }: { children: ReactNode }) {
  const { pendentes, apresentados } = useComunicadosDaEntrada()
  const [aberto, setAberto] = useState(false)
  const { prontos, slides } = useComunicados(pendentes || aberto)
  const dialogo = useRef<HTMLDialogElement>(null)
  const anterior = useRef<Element | null>(null)
  const idTitulo = useId()

  const abrir = useCallback((comPonteiro: boolean) => {
    const d = dialogo.current
    if (!d || document.querySelector('dialog[open]')) return // nunca sobre outra janela modal (painel do celular)
    anterior.current = document.activeElement
    d.dataset.animar = String(comPonteiro)
    d.showModal()
    // Foco no título (diálogo longo, padrão do APG): começa no topo; Tab segue para "Fechar" e para os controles.
    d.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
    setAberto(true)
  }, [])

  useEffect(() => {
    if (!pendentes || !prontos) return
    const outra = document.querySelector('dialog[open]')
    if (slides.length === 0 || !outra) {
      apresentados()
      if (slides.length > 0) abrir(false)
      return
    }
    // Outra janela modal aberta (painel do celular): os comunicados esperam ela fechar, em vez de se perderem.
    const tentar = () => {
      if (document.querySelector('dialog[open]')) return
      apresentados()
      abrir(false)
    }
    outra.addEventListener('close', tentar, { once: true })
    return () => outra.removeEventListener('close', tentar)
  }, [pendentes, prontos, slides.length, apresentados, abrir])

  // Recarregada com a modal aberta e sem nada mais a mostrar (todos retirados): fecha em vez de ficar vazia.
  useEffect(() => {
    if (aberto && prontos && slides.length === 0) dialogo.current?.close()
  }, [aberto, prontos, slides.length])

  function aoFechar() {
    setAberto(false) // desmonta o carrossel: o temporizador acaba junto
    const alvo = anterior.current
    if (alvo instanceof HTMLElement && alvo.isConnected && alvo !== document.body) alvo.focus()
    else document.querySelector<HTMLElement>('#conteudo h1')?.focus()
  }

  return (
    <AbrirComunicados.Provider value={abrir}>
      {children}
      <dialog ref={dialogo} className={estilos.modal} data-varios={slides.length > 1} aria-labelledby={idTitulo} onClose={aoFechar}>
        <div className={estilos.topo}>
          <h2 id={idTitulo} tabIndex={-1} className={estilos.titulo}>
            Comunicados
          </h2>
          <button type="button" className={mural.seta} onClick={() => dialogo.current?.close()}>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
              <path d="M4.5 4.5l9 9M13.5 4.5l-9 9" />
            </svg>
            <span className="visualmente-oculto">Fechar comunicados</span>
          </button>
        </div>
        {aberto && slides.length > 0 && <Carrossel slides={slides} />}
      </dialog>
    </AbrirComunicados.Provider>
  )
}

/**
 * Carrossel com avanço automático (padrão do WAI-ARIA): pausa com o mouse sobre ele, com o foco do teclado dentro
 * (até "Retomar") e depois de anterior/próximo (até "Retomar"); com movimento reduzido começa pausado. Volta ao
 * primeiro depois do último, sem fechar. Com um slide só: sem controles e sem temporizador. Nunca move o foco.
 */
function Carrossel(props: { slides: Slide[] }) {
  // Congelados enquanto a modal está aberta: uma recarga em segundo plano não troca o comunicado que está sendo lido.
  const [slides] = useState(props.slides)
  const total = slides.length
  const [indice, setIndice] = useState(0)
  const [rodando, setRodando] = useState(() => total > 1 && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  const [sobOMouse, setSobOMouse] = useState(false)
  const [peloTempo, setPeloTempo] = useState(false) // só a troca automática tem a entrada suave
  const corpo = useRef<HTMLDivElement>(null)
  const botaoDePausa = useRef<HTMLButtonElement>(null)
  const atual = Math.min(indice, total - 1) // a lista pode encolher ao recarregar
  const slide = slides[atual]!
  const avancando = rodando && !sobOMouse && total > 1

  useEffect(() => {
    if (!avancando) return
    const temporizador = window.setTimeout(() => {
      setPeloTempo(true)
      setIndice((atual + 1) % total)
    }, INTERVALO_DOS_COMUNICADOS)
    return () => window.clearTimeout(temporizador)
  }, [avancando, atual, total])

  // Cada comunicado começa do topo (o foco fica onde está).
  useLayoutEffect(() => {
    if (corpo.current) corpo.current.scrollTop = 0
  }, [atual])

  function ir(passo: number) {
    setPeloTempo(false)
    setRodando(false)
    setIndice((atual + passo + total) % total)
  }

  function aoFocar(e: FocusEvent<HTMLDivElement>) {
    // Foco do teclado no conteúdo ou num controle pausa; o próprio botão de pausa fica de fora, porque é ele que retoma.
    const alvo = e.target as Element
    if (alvo !== botaoDePausa.current && alvo.matches(':focus-visible')) setRodando(false)
  }

  return (
    <div
      className={estilos.carrossel}
      role="region"
      aria-roledescription="carrossel"
      aria-label="Sequência de comunicados"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setSobOMouse(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setSobOMouse(false)}
      onFocus={aoFocar}
    >
      {total > 1 && (
        <div className={estilos.controles}>
          <button ref={botaoDePausa} type="button" className={estilos.pausa} onClick={() => setRodando(!rodando)}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" focusable="false">
              {rodando ? <path d="M4 3h2.75v10H4zM9.25 3H12v10H9.25z" /> : <path d="M4.5 2.75v10.5L13 8z" />}
            </svg>
            {rodando ? 'Pausar' : 'Retomar'}
          </button>
          <div className={mural.controles}>
            <button type="button" className={mural.seta} onClick={() => ir(-1)}>
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                <path d="M11 4 6 9l5 5" />
              </svg>
              <span className="visualmente-oculto">Comunicado anterior</span>
            </button>
            <p className={mural.contador} aria-hidden="true">
              {atual + 1} de {total}
            </p>
            <button type="button" className={mural.seta} onClick={() => ir(1)}>
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                <path d="M7 4l5 5-5 5" />
              </svg>
              <span className="visualmente-oculto">Próximo comunicado</span>
            </button>
          </div>
        </div>
      )}
      {/* Anunciado só quando a troca não é automática (sem avanço, ou pausado). */}
      <div ref={corpo} className={estilos.corpo} aria-live={avancando ? 'off' : 'polite'}>
        <div key={atual} className={estilos.slide} data-pelo-tempo={peloTempo} role="group" aria-roledescription="slide" aria-label={`${atual + 1} de ${total}`}>
          {slide.tipo === 'aniversario' ? (
            <>
              <h3 className={mural.tituloInformativo}>Aniversariantes de hoje</h3>
              <ul className={estilos.pessoas}>
                {slide.pessoas.map((a, i) => (
                  <li key={`${i}-${a.nome}`}>
                    <Retrato imagem={a.imagem} nome={a.nome} tamanho={4} />
                    <span>{a.nome}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <CorpoDoInformativo item={slide.informativo} />
          )}
        </div>
      </div>
    </div>
  )
}
