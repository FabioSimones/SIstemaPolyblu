import { useState, type CSSProperties } from 'react'
import type { Imagem } from '../api/conta'
import { avatarPorId } from './avatares'
import estilos from './Retrato.module.css'

type Props = {
  imagem: Imagem
  /** Nome da pessoa: dá a inicial da imagem padrão. */
  nome: string
  /** Diâmetro em rem. */
  tamanho: number
  /** Nome acessível. Sem ele, o retrato é decorativo (o nome da pessoa já está ao lado). */
  rotulo?: string
  className?: string
}

/**
 * Imagem de uma conta em círculo: foto, avatar ou a padrão (inicial em círculo grafite com o traço laranja). Se a foto
 * não carregar (removida, conta inativada, sem rede), mostra a padrão.
 */
export function Retrato({ imagem, nome, tamanho, rotulo, className }: Props) {
  const [falhou, setFalhou] = useState<string | null>(null)
  const px = Math.round(tamanho * 16)
  // Só URLs da própria API (defesa em profundidade: o servidor gera /api/fotos/<chave>).
  const foto = imagem.tipo === 'foto' && imagem.url.startsWith('/api/') ? imagem.url : null
  const fonte = foto ? (falhou === foto ? null : foto) : imagem.tipo === 'avatar' ? (avatarPorId(imagem.avatar)?.url ?? null) : null
  const classes = [estilos.retrato, fonte ? null : estilos.padrao, className].filter(Boolean).join(' ')
  const acessivel = rotulo ? { role: 'img', 'aria-label': rotulo } : { 'aria-hidden': true }
  return (
    <span className={classes} style={{ '--tamanho': `${tamanho}rem` } as CSSProperties} {...acessivel}>
      {fonte ? (
        <img src={fonte} alt="" width={px} height={px} onError={() => imagem.tipo === 'foto' && setFalhou(imagem.url)} />
      ) : (
        nome.trim().charAt(0).toUpperCase() || '?'
      )}
    </span>
  )
}
