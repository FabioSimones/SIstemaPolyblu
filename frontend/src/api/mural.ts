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

/** Mês corrente no fuso da empresa. */
export interface AniversariantesDoMes {
  mes: number
  dia: number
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
export const CHAVE_ANIVERSARIANTES = [...CHAVE_MURAL, 'aniversariantes'] as const
export const CHAVE_INFORMATIVOS_DO_MURAL = [...CHAVE_MURAL, 'informativos'] as const

export const aniversariantesDoMes = (signal?: AbortSignal) =>
  exigir(requisicao<AniversariantesDoMes>('/api/mural/aniversariantes', { signal }))

export const informativosDoMural = (signal?: AbortSignal) =>
  exigir(requisicao<InformativoDoMural[]>('/api/mural/informativos', { signal }))
