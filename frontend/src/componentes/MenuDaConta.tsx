import { useEffect, useId, useRef, useState, type FocusEvent, type MouseEvent } from 'react'
import { Link } from 'react-router'
import type { Imagem } from '../api/conta'
import { Botao } from './Botao'
import estilos from './MenuDaConta.module.css'
import { Retrato } from './Retrato'

type Props = {
  usuario: string
  roles: string[]
  imagem: Imagem
  /** Link para a página "Imagem do perfil" (fora da troca obrigatória de senha, em que só a troca está disponível). */
  comImagemDoPerfil?: boolean
  saindo: boolean
  aoSair: () => void
}

/**
 * Controle de conta (padrão de divulgação): mostra quem está conectado e, ao abrir, as funções e a ação de sair.
 * Abre no clique ou pelo teclado; fecha com Esc (devolvendo o foco ao botão), clique fora ou foco saindo do controle.
 * Animação só em CSS e só quando o comando vem do ponteiro; pelo teclado (Enter, Espaço, Esc, Tab) a troca é imediata.
 */
export function MenuDaConta({ usuario, roles, imagem, comImagemDoPerfil = false, saindo, aoSair }: Props) {
  const [aberto, setAberto] = useState(false)
  const [peloTeclado, setPeloTeclado] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const idPainel = useId()

  useEffect(() => {
    if (!aberto) return
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        setPeloTeclado(true)
        setAberto(false)
        botao.current?.focus()
      }
    }
    function aoTocarFora(evento: PointerEvent) {
      if (!raiz.current?.contains(evento.target as Node)) setAberto(false)
    }
    document.addEventListener('keydown', aoTeclar)
    document.addEventListener('pointerdown', aoTocarFora)
    return () => {
      document.removeEventListener('keydown', aoTeclar)
      document.removeEventListener('pointerdown', aoTocarFora)
    }
  }, [aberto])

  function alternar(evento: MouseEvent<HTMLButtonElement>) {
    // detail === 0: acionado pelo teclado (Enter/Espaço) — sem animação (ação repetida, resposta imediata).
    setPeloTeclado(evento.detail === 0)
    setAberto((valor) => !valor)
  }

  function aoPerderFoco(evento: FocusEvent<HTMLDivElement>) {
    // Clique fora já fechou no pointerdown; aqui sobra a saída pelo Tab, ação de teclado e por isso sem animação.
    if (aberto && !raiz.current?.contains(evento.relatedTarget as Node | null)) {
      setPeloTeclado(true)
      setAberto(false)
    }
  }

  return (
    <div ref={raiz} className={estilos.raiz} data-instantaneo={peloTeclado} onBlur={aoPerderFoco}>
      <button
        ref={botao}
        type="button"
        className={estilos.gatilho}
        aria-expanded={aberto}
        aria-controls={idPainel}
        onClick={alternar}
      >
        <Retrato imagem={imagem} nome={usuario} tamanho={2} />
        <span className={estilos.nome}>
          <span className="visualmente-oculto">Conta de</span> {usuario}
        </span>
        <svg className={estilos.seta} width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
          <path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <div
        id={idPainel}
        className={estilos.painel}
        data-aberto={aberto}
        inert={!aberto} // fora do Tab e do clique já durante a saída animada (visibility só muda ao fim dela)
        role="group"
        aria-label="Sua conta"
      >
        <div className={estilos.identidade}>
          <Retrato imagem={imagem} nome={usuario} tamanho={3} />
          <div className={estilos.quem}>
            <p className={estilos.rotulo}>Conectado como</p>
            <p className={estilos.usuario}>{usuario}</p>
          </div>
        </div>
        <p className={estilos.funcoes}>
          <span className={estilos.rotuloFuncao}>{roles.length === 1 ? 'Função: ' : 'Funções: '}</span>
          {roles.join(', ')}
        </p>
        {comImagemDoPerfil && (
          // A página abre com o foco no título, o que fecha o painel (saída do foco); fecha também aqui, já no clique.
          <Link
            to="/conta/imagem"
            className={estilos.acao}
            onClick={(e) => {
              setPeloTeclado(e.detail === 0)
              setAberto(false)
            }}
          >
            Imagem do perfil
          </Link>
        )}
        <Botao variante="secundario" carregando={saindo} textoCarregando="Saindo…" onClick={aoSair} className={estilos.sair}>
          Sair
        </Botao>
      </div>
    </div>
  )
}
