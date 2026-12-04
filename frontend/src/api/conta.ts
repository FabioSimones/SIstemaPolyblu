import { exigir, requisicao } from './cliente'

export type IdDoAvatar = 'avatar-01' | 'avatar-02' | 'avatar-03' | 'avatar-04' | 'avatar-05' | 'avatar-06' | 'avatar-07' | 'avatar-08'

/** Imagem de uma conta: a padrão (inicial em círculo grafite), um dos avatares do projeto ou uma foto enviada. */
export type Imagem = { tipo: 'padrao' } | { tipo: 'avatar'; avatar: IdDoAvatar } | { tipo: 'foto'; url: string }

/** Limites de envio de imagem (conferidos de verdade pelo servidor; aqui só para avisar antes de enviar). */
export const TIPOS_DE_IMAGEM = ['image/jpeg', 'image/png']
export const TAMANHO_MAXIMO_DE_IMAGEM = 5 * 1024 * 1024

/** Só a própria conta: as rotas não recebem id. Mudar a imagem não encerra sessões. */
export const escolherAvatar = (avatar: IdDoAvatar) =>
  exigir(requisicao<Imagem>('/api/conta/imagem/avatar', { metodo: 'PUT', corpo: { avatar } }))

export function enviarFoto(arquivo: File) {
  const corpo = new FormData()
  corpo.append('arquivo', arquivo)
  return exigir(requisicao<Imagem>('/api/conta/imagem/foto', { metodo: 'POST', corpo }))
}

export const removerImagem = () => exigir(requisicao<Imagem>('/api/conta/imagem', { metodo: 'DELETE' }))
