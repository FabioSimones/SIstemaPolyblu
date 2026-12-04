import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useId, useRef } from 'react'
import { CHAVE_MURAL, aniversariantesDoMes, registrarApresentacao, type AniversariantesDoMes } from '../../api/mural'
import { Botao } from '../../componentes/Botao'
import { Retrato } from '../../componentes/Retrato'
import { Carregando } from '../usuarios/comum'
import { FalhaDaSecao } from './Estados'
import estilos from './Mural.module.css'

const CHAVE = [...CHAVE_MURAL, 'aniversariantes']
const MES = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' })
export const nomeDoMes = (mes: number) => MES.format(Date.UTC(2000, mes - 1, 1))
const dois = (n: number) => String(n).padStart(2, '0')

/**
 * Aniversariantes do mês (nome completo, imagem e dia/mês, na ordem do servidor), com destaque para os de hoje. Se a
 * modal de hoje ainda não foi apresentada a esta conta, abre-a uma vez e registra a apresentação; o botão "Ver
 * aniversariantes de hoje" a reabre sem registrar de novo.
 */
export function Aniversariantes() {
  const consultas = useQueryClient()
  const consulta = useQuery({ queryKey: CHAVE, queryFn: ({ signal }) => aniversariantesDoMes(signal) })
  const dialogo = useRef<HTMLDialogElement>(null)
  const anterior = useRef<Element | null>(null)
  // Já apresentada nesta montagem: um refetch antes do registro (ou depois de uma falha dele) não a reabre.
  const apresentada = useRef(false)
  const idTitulo = useId()
  const idModal = useId()
  const hoje = consulta.data?.aniversariantes.filter((a) => a.hoje) ?? []
  const apresentar = consulta.data?.apresentarModal === true && hoje.length > 0

  /** Abre a modal, se não houver outra janela modal aberta (como o painel de navegação do celular). */
  const abrir = useCallback((comPonteiro: boolean) => {
    const d = dialogo.current
    if (!d || document.querySelector('dialog[open]')) return false
    anterior.current = document.activeElement
    d.dataset.animar = String(comPonteiro) // entrada curta só com o ponteiro; pelo teclado ou sozinha, imediata
    d.showModal()
    // Foco no título (padrão APG para diálogo longo): com muitos nomes ou texto ampliado, o foco em "Fechar", no fim,
    // rolaria o diálogo até lá e esconderia o título e as primeiras pessoas. Tab segue para "Fechar".
    d.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
    d.scrollTop = 0
    return true
  }, [])

  useEffect(() => {
    if (!apresentar || apresentada.current || !abrir(false)) return
    apresentada.current = true
    // Uma apresentação por dia: o cache já deixa de pedir a modal (voltar ao mural não a reabre) e o servidor registra.
    consultas.setQueryData<AniversariantesDoMes>(CHAVE, (d) => d && { ...d, apresentarModal: false })
    registrarApresentacao().catch(() => undefined) // falha silenciosa: no máximo, a modal aparece de novo amanhã cedo
  }, [apresentar, abrir, consultas])

  function aoFechar() {
    const alvo = anterior.current
    if (alvo instanceof HTMLElement && alvo.isConnected && alvo !== document.body) alvo.focus()
    else document.querySelector<HTMLElement>('#conteudo h1')?.focus()
  }

  const dados = consulta.data
  return (
    <aside className={estilos.aniversariantes} aria-labelledby={idTitulo}>
      <h2 id={idTitulo} className={estilos.subtitulo}>
        {dados ? `Aniversariantes de ${nomeDoMes(dados.mes)}` : 'Aniversariantes do mês'}
      </h2>
      {consulta.isPending && <Carregando texto="Carregando aniversariantes…" />}
      {consulta.isError && <FalhaDaSecao erro={consulta.error} tentando={consulta.isFetching} aoTentar={() => void consulta.refetch()} />}
      {dados?.aniversariantes.length === 0 && <p className={estilos.vazio}>Nenhum aniversariante neste mês.</p>}
      {dados && dados.aniversariantes.length > 0 && (
        <ul className={estilos.lista}>
          {dados.aniversariantes.map((a, i) => (
            <li key={`${i}-${a.nome}`} className={estilos.pessoa} data-hoje={a.hoje}>
              <Retrato imagem={a.imagem} nome={a.nome} tamanho={2.5} />
              <span className={estilos.nome}>{a.nome}</span>
              <span className={estilos.data}>
                <time dateTime={`--${dois(a.mes)}-${dois(a.dia)}`}>
                  {dois(a.dia)}/{dois(a.mes)}
                </time>
                {a.hoje && <span className={estilos.hoje}>Hoje</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {hoje.length > 0 && (
        <>
          <Botao type="button" variante="secundario" aria-haspopup="dialog" aria-controls={idModal} onClick={(e) => abrir(e.detail !== 0)}>
            Ver aniversariantes de hoje
          </Botao>
          <dialog ref={dialogo} id={idModal} className={estilos.modal} aria-labelledby={`${idModal}-titulo`} onClose={aoFechar}>
            <h2 id={`${idModal}-titulo`} tabIndex={-1} className={estilos.tituloModal}>
              Aniversariantes de hoje
            </h2>
            <ul className={estilos.listaModal}>
              {hoje.map((a, i) => (
                <li key={`${i}-${a.nome}`}>
                  <Retrato imagem={a.imagem} nome={a.nome} tamanho={4.5} />
                  <span>{a.nome}</span>
                </li>
              ))}
            </ul>
            <Botao type="button" variante="secundario" onClick={() => dialogo.current?.close()} className={estilos.fecharModal}>
              Fechar
            </Botao>
          </dialog>
        </>
      )}
    </aside>
  )
}
