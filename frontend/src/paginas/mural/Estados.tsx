import { Botao } from '../../componentes/Botao'
import { mensagemDe } from '../usuarios/comum'
import estilos from './Mural.module.css'

/** Falha ao carregar uma seção do mural: a mensagem e "Tentar de novo"; as outras seções continuam. */
export function FalhaDaSecao({ erro, tentando, aoTentar }: { erro: unknown; tentando: boolean; aoTentar: () => void }) {
  return (
    <div className={estilos.falha} role="alert">
      <p>{mensagemDe(erro)}</p>
      <Botao type="button" variante="secundario" carregando={tentando} textoCarregando="Tentando…" onClick={aoTentar}>
        Tentar de novo
      </Botao>
    </div>
  )
}
