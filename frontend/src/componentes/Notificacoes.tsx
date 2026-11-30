import { useEffect, useRef } from 'react'
import { Toaster, toast, type ToastClassnames } from 'sonner'
import estilos from './Notificacoes.module.css'

export const DURACAO_NOTIFICACAO = 5000

type Dados = { tipo: 'erro' | 'sucesso' | 'informacao'; titulo: string; descricao?: string }

const FUNCAO = { erro: toast.error, sucesso: toast.success, informacao: toast.info } as const
const DO_TIPO: Partial<Record<string, typeof toast.error>> = { error: toast.error, success: toast.success, info: toast.info }
let sequencia = 0
let regiaoMontada: HTMLElement | null = null

// Lido do DOM a cada uso (e não guardado num indicador): fechar a notificação com o foco nela remove o elemento sem
// garantir um focusout, e um indicador preso deixaria as próximas notificações sem prazo.
const focoNaRegiao = () => Boolean(regiaoMontada?.contains(document.activeElement))
const prazo = (comFoco: boolean) => (comFoco ? Infinity : DURACAO_NOTIFICACAO)

// Mesmo id: a biblioteca só troca o prazo da notificação visível, sem recriá-la nem reanunciá-la.
// A função do mesmo tipo preserva o tipo (toast() simples o apagaria).
function definirPrazo(comFoco: boolean) {
  for (const v of toast.getToasts()) if ('title' in v && v.type) DO_TIPO[v.type]?.(v.title, { id: v.id, duration: prazo(comFoco) })
}

// Uma notificação fechada com o foco nela sai do DOM sem focusout: depois da saída (200 ms), as que restarem
// voltam a ter prazo se o foco não estiver mais na região.
const reavaliarDepoisDeFechar = () => setTimeout(() => definirPrazo(focoNaRegiao()), 250)

/**
 * Mostra o resultado de uma operação ou um erro geral. Cada chamada é um acontecimento novo, anunciado uma vez:
 * substitui a notificação anterior da mesma `chave` em vez de empilhar cópias. Validação de campo não passa por aqui.
 */
export function notificar(chave: string, { tipo, titulo, descricao }: Dados) {
  fecharNotificacoes(chave)
  FUNCAO[tipo](titulo, { id: `${chave}-${++sequencia}`, description: descricao, duration: prazo(focoNaRegiao()), onDismiss: reavaliarDepoisDeFechar })
}

/** Fecha as notificações visíveis de um assunto (ex.: as da sessão, quando a pessoa entra). */
export function fecharNotificacoes(chave: string) {
  for (const anterior of toast.getToasts()) if (String(anterior.id).startsWith(`${chave}-`)) toast.dismiss(anterior.id)
}

/**
 * Região única das notificações (Sonner 2.0.8): canto superior direito, 5000 ms, botão de fechar, sem fundo
 * bloqueante e sem tomar o foco. A biblioteca pausa a contagem com o mouse, mas não com o teclado: enquanto o foco
 * estiver na região, as notificações ficam sem prazo e voltam a 5000 ms quando ele sai.
 */
export function Notificacoes() {
  const regiao = useRef<HTMLElement>(null)

  useEffect(() => {
    const elemento = regiao.current
    if (!elemento) return
    regiaoMontada = elemento
    const aoEntrar = (evento: FocusEvent) => {
      if (!elemento.contains(evento.relatedTarget as Node | null)) definirPrazo(true)
    }
    const aoSair = (evento: FocusEvent) => {
      if (!elemento.contains(evento.relatedTarget as Node | null)) definirPrazo(false)
    }
    elemento.addEventListener('focusin', aoEntrar)
    elemento.addEventListener('focusout', aoSair)
    return () => {
      elemento.removeEventListener('focusin', aoEntrar)
      elemento.removeEventListener('focusout', aoSair)
      regiaoMontada = null
    }
  }, [])

  return (
    <Toaster
      ref={regiao}
      position="top-right"
      offset={{ top: '1.5rem', right: '1.5rem' }}
      mobileOffset={{ top: '0.75rem', right: '0.75rem', left: '0.75rem' }}
      duration={DURACAO_NOTIFICACAO}
      theme="light"
      closeButton
      customAriaLabel="Notificações (Alt+T)"
      className={estilos.regiao ?? ''}
      icons={{
        error: <span className={estilos.sinal} />,
        success: <span className={estilos.sinal} />,
        info: <span className={estilos.sinal} />,
      }}
      toastOptions={{
        unstyled: true,
        closeButtonAriaLabel: 'Fechar notificação',
        classNames: {
          toast: estilos.notificacao,
          icon: estilos.icone,
          content: estilos.conteudo,
          title: estilos.titulo,
          description: estilos.descricao,
          closeButton: estilos.fechar,
          error: estilos.erro,
          success: estilos.sucesso,
          info: estilos.informacao,
        } as ToastClassnames, // as classes dos módulos CSS são tipadas como opcionais
      }}
    />
  )
}
