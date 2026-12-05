import { useEffect } from 'react'
import { Outlet } from 'react-router'
import { ErroApi, MENSAGENS } from '../api/cliente'
import type { UsuarioAutenticado } from '../api/autenticacao'
import { MenuDaConta } from '../componentes/MenuDaConta'
import { Moldura } from '../componentes/Moldura'
import { notificar } from '../componentes/Notificacoes'
import { ListaDeModulos, useModuloAtivo } from '../navegacao/Listas'
import { MenuLateral } from '../navegacao/MenuLateral'
import { PainelDeNavegacao } from '../navegacao/PainelDeNavegacao'
import { useSair } from '../sessao/Sessao'
import { ProvedorDeComunicados } from './mural/Comunicados'
import estilos from './AreaAutenticada.module.css'

/**
 * Moldura de todas as telas autenticadas: Mural e módulos no cabeçalho (no celular, botão de menu e nome do módulo), menu
 * lateral dentro de um módulo e controle de conta. Cada página dá foco ao próprio título ao abrir. Depois do login,
 * a modal de comunicados abre sobre tudo (ProvedorDeComunicados).
 */
export function AreaAutenticada({ usuario }: { usuario: UsuarioAutenticado }) {
  const sair = useSair()
  const modulo = useModuloAtivo()

  // Falha ao sair (a sessão já expirada é tratada pela tela de entrada): notificação e foco no título da página, o que
  // fecha o controle de conta, cujo painel aberto cobriria a notificação. Cada falha é anunciada uma vez.
  useEffect(() => {
    const erro = sair.error
    if (!erro || (erro instanceof ErroApi && erro.tipo === 'nao-autenticado')) return
    const mensagem = erro instanceof ErroApi ? erro.message : MENSAGENS.inesperado
    document.querySelector<HTMLElement>('#conteudo h1')?.focus()
    notificar('sessao', { tipo: 'erro', titulo: 'Não foi possível sair', descricao: `${mensagem} Sua sessão continua aberta.` })
  }, [sair.error])

  return (
    <ProvedorDeComunicados>
      <Moldura
        inicio={<PainelDeNavegacao />}
        navegacao={
          <>
            {modulo && (
              <span className={estilos.moduloAtual}>
                <span className="visualmente-oculto">Módulo: </span>
                {modulo.nome}
              </span>
            )}
            <div className={estilos.barra}>
              <ListaDeModulos variante="barra" />
            </div>
          </>
        }
        direita={
          <MenuDaConta usuario={usuario.usuario} roles={usuario.roles} imagem={usuario.imagem} comImagemDoPerfil saindo={sair.isPending} aoSair={() => sair.mutate()} />
        }
        lateral={modulo?.grupos ? <MenuLateral modulo={modulo} /> : undefined}
      >
        <Outlet />
      </Moldura>
    </ProvedorDeComunicados>
  )
}
