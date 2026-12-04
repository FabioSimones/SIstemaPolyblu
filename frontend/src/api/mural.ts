import { exigir, requisicao } from './cliente'
import type { Imagem } from './conta'

/** Aniversariante do mês: só nome completo, dia e mês (sem ano, idade, contatos ou id). */
export interface Aniversariante {
  nome: string
  dia: number
  mes: number
  hoje: boolean
  imagem: Imagem
}

/** Mês corrente no fuso da empresa; `apresentarModal`: a modal de hoje ainda não foi apresentada a esta conta. */
export interface AniversariantesDoMes {
  mes: number
  dia: number
  apresentarModal: boolean
  aniversariantes: Aniversariante[]
}

/** Informativo vigente, já na ordem de exibição. `imagem`: endereço da imagem, servida com a sessão. */
export interface InformativoDoMural {
  id: number
  titulo: string
  texto: string
  imagem: string | null
  descricaoDaImagem: string | null
}

export const CHAVE_MURAL = ['mural'] as const

export const aniversariantesDoMes = (signal?: AbortSignal) =>
  exigir(requisicao<AniversariantesDoMes>('/api/mural/aniversariantes', { signal }))

/** Registra que a modal de hoje foi apresentada (204). */
export const registrarApresentacao = () => requisicao<void>('/api/mural/aniversariantes/apresentacao', { metodo: 'POST' })

export const informativosDoMural = (signal?: AbortSignal) =>
  exigir(requisicao<InformativoDoMural[]>('/api/mural/informativos', { signal }))
