import { ErroApi } from '../../api/cliente'
import { TAMANHO_MAXIMO_DE_IMAGEM, TIPOS_DE_IMAGEM } from '../../api/conta'
import { mensagemDe } from '../usuarios/comum'

/** Dica dos limites de envio (os mesmos do servidor, que é quem confere de verdade). */
export const LIMITES_DE_IMAGEM = 'JPEG ou PNG, até 5 MB, de 128 a 8000 px por lado.'

/** Conferência antes de enviar: só tipo e tamanho. Formato real, dimensões e arquivo corrompido ficam com o servidor. */
export function conferirArquivo(arquivo: File | null | undefined): string | undefined {
  if (!arquivo) return 'Escolha o arquivo que quer enviar.'
  const tipoAceito = TIPOS_DE_IMAGEM.includes(arquivo.type) || (arquivo.type === '' && /\.(jpe?g|png)$/i.test(arquivo.name))
  if (!tipoAceito) return 'Escolha uma imagem em JPEG ou PNG.'
  if (arquivo.size > TAMANHO_MAXIMO_DE_IMAGEM) return 'O arquivo passa de 5 MB. Escolha uma imagem menor.'
  return undefined
}

/** Mensagem de uma falha de envio que não é de campo (503: servidor ocupado processando outras imagens). */
export const mensagemDoEnvio = (erro: unknown) =>
  erro instanceof ErroApi && erro.status === 503 && erro.erros.length === 0
    ? 'O servidor está ocupado processando outras imagens. Aguarde alguns segundos e tente de novo.'
    : mensagemDe(erro)
