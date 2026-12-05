import { useQuery } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { CHAVE_INFORMATIVOS_DO_MURAL, informativosDoMural, type InformativoDoMural } from '../../api/mural'
import { Carregando } from '../usuarios/comum'
import { FalhaDaSecao } from './Estados'
import estilos from './Mural.module.css'

/**
 * Informativos vigentes em carrossel (padrão do WAI-ARIA): um por vez, botões anterior/próximo fixos acima do
 * conteúdo, contador visível e troca imediata. Sem avanço automático e sem arrastar: é a consulta fora da modal de
 * comunicados (que tem avanço automático).
 */
export function Informativos() {
  const consulta = useQuery({ queryKey: CHAVE_INFORMATIVOS_DO_MURAL, queryFn: ({ signal }) => informativosDoMural(signal) })
  const [indice, setIndice] = useState(0)
  const idTitulo = useId()
  const itens = consulta.data ?? []
  const total = itens.length
  const atual = Math.min(indice, Math.max(total - 1, 0)) // a lista pode encolher ao recarregar
  const item = itens[atual]

  return (
    // Sem rótulo na seção: a região com nome é o próprio carrossel (nome "Informativos", do título).
    <section className={estilos.informativos}>
      <h2 id={idTitulo} className={estilos.subtitulo}>
        Informativos
      </h2>
      {consulta.isPending && <Carregando texto="Carregando informativos…" />}
      {consulta.isError && <FalhaDaSecao erro={consulta.error} tentando={consulta.isFetching} aoTentar={() => void consulta.refetch()} />}
      {consulta.data?.length === 0 && <p className={estilos.vazio}>Nenhum informativo publicado no momento.</p>}
      {item && (
        <div className={estilos.carrossel} role="region" aria-roledescription="carrossel" aria-labelledby={idTitulo}>
          {total > 1 && (
            <div className={estilos.controles}>
              <button type="button" className={estilos.seta} onClick={() => setIndice((atual - 1 + total) % total)}>
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                  <path d="M11 4 6 9l5 5" />
                </svg>
                <span className="visualmente-oculto">Informativo anterior</span>
              </button>
              <p className={estilos.contador} aria-hidden="true">
                {atual + 1} de {total}
              </p>
              <button type="button" className={estilos.seta} onClick={() => setIndice((atual + 1) % total)}>
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                  <path d="M7 4l5 5-5 5" />
                </svg>
                <span className="visualmente-oculto">Próximo informativo</span>
              </button>
            </div>
          )}
          {/* Sem avanço automático: a troca feita pela pessoa é anunciada. */}
          <div aria-live="polite">
            <div key={item.id} className={estilos.slide} role="group" aria-roledescription="slide" aria-label={`${atual + 1} de ${total}`}>
              <CorpoDoInformativo item={item} />
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

/** Título, imagem (só se servida pela aplicação) e texto de um informativo: no mural e na modal de comunicados. */
export function CorpoDoInformativo({ item }: { item: InformativoDoMural }) {
  return (
    <>
      <h3 className={estilos.tituloInformativo}>{item.titulo}</h3>
      {item.imagem?.startsWith('/api/') && <img className={estilos.imagem} src={item.imagem} alt={item.descricaoDaImagem ?? ''} loading="lazy" />}
      <p className={estilos.texto}>{item.texto}</p>
    </>
  )
}
