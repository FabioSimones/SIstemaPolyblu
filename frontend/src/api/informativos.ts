import { exigir, requisicao } from './cliente'

export type SituacaoDoInformativo = 'Rascunho' | 'Agendado' | 'Vigente' | 'Encerrado'

/** Informativo na lista da administração. Datas no formato AAAA-MM-DD (inclusivas, no fuso da empresa). */
export interface InformativoResumo {
  id: number
  titulo: string
  inicio: string
  termino: string
  ordem: number
  publicado: boolean
  situacao: SituacaoDoInformativo
  imagem: string | null
  versao: number
}

export interface Informativo extends InformativoResumo {
  texto: string
  descricaoDaImagem: string | null
}

export interface CamposDoInformativo {
  titulo: string
  texto: string
  inicio: string
  termino: string
  ordem: number
  descricaoDaImagem: string | null
}

/** Admin, Gerente e Supervisor cadastram e publicam (Supervisor desde 2026-12-04; a API decide de fato). */
export const PERFIS_DOS_INFORMATIVOS = ['Admin', 'Gerente', 'Supervisor']

const caminho = (id: number | string) => `/api/informativos/${encodeURIComponent(id)}`

export const listarInformativos = (signal?: AbortSignal) => exigir(requisicao<InformativoResumo[]>('/api/informativos', { signal }))

export const obterInformativo = (id: string, signal?: AbortSignal) => exigir(requisicao<Informativo>(caminho(id), { signal }))

/** Nasce como rascunho (não publicado). */
export const criarInformativo = (campos: CamposDoInformativo) =>
  exigir(requisicao<Informativo>('/api/informativos', { metodo: 'POST', corpo: campos }))

export const alterarInformativo = (id: number, campos: CamposDoInformativo, versao: number) =>
  exigir(requisicao<Informativo>(caminho(id), { metodo: 'PUT', corpo: { ...campos, versao } }))

export const alterarPublicacao = (id: number, publicado: boolean, versao: number) =>
  exigir(requisicao<Informativo>(`${caminho(id)}/publicacao`, { metodo: 'PUT', corpo: { publicado, versao } }))

export function enviarImagemDoInformativo(id: number, arquivo: File, versao: number) {
  const corpo = new FormData()
  corpo.append('arquivo', arquivo)
  return exigir(requisicao<Informativo>(`${caminho(id)}/imagem?versao=${versao}`, { metodo: 'POST', corpo }))
}

export const removerImagemDoInformativo = (id: number, versao: number) =>
  exigir(requisicao<Informativo>(`${caminho(id)}/imagem?versao=${versao}`, { metodo: 'DELETE' }))
