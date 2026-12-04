import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import type { UsuarioAutenticado } from '../api/autenticacao'
import { ErroApi, MENSAGENS } from '../api/cliente'
import { Botao } from '../componentes/Botao'
import { Campo } from '../componentes/Campo'
import { MenuDaConta } from '../componentes/MenuDaConta'
import { Moldura } from '../componentes/Moldura'
import { notificar } from '../componentes/Notificacoes'
import { useSair, useTrocarSenha } from '../sessao/Sessao'
import estilos from './Formularios.module.css'

type Erros = { senhaAtual?: string | undefined; novaSenha?: string | undefined; confirmacao?: string | undefined }

/**
 * Primeiro acesso com senha temporária: a única tela disponível até a troca (sem módulos nem navegação; a API também
 * recusa os módulos). Depois da troca, a sessão atualizada abre a área autenticada no mural (`/`).
 */
export function PaginaTrocaDeSenha({ usuario }: { usuario: UsuarioAutenticado }) {
  const trocar = useTrocarSenha()
  const navegar = useNavigate()
  const sair = useSair()
  const [senhaAtual, setSenhaAtual] = useState('')
  const [novaSenha, setNovaSenha] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [erros, setErros] = useState<Erros>({})
  const refTitulo = useRef<HTMLHeadingElement>(null)
  const refSenhaAtual = useRef<HTMLInputElement>(null)
  const refNovaSenha = useRef<HTMLInputElement>(null)
  const refConfirmacao = useRef<HTMLInputElement>(null)

  useLayoutEffect(() => {
    document.title = 'Troque sua senha — Polyline'
    refTitulo.current?.focus()
  }, [])

  function focarPrimeiro(e: Erros) {
    if (e.senhaAtual) refSenhaAtual.current?.focus()
    else if (e.novaSenha) refNovaSenha.current?.focus()
    else if (e.confirmacao) refConfirmacao.current?.focus()
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (trocar.isPending) return
    const novos: Erros = {}
    if (senhaAtual === '') novos.senhaAtual = 'Informe a senha temporária que você recebeu.'
    if (novaSenha === '') novos.novaSenha = 'Informe a nova senha.'
    if (confirmacao !== novaSenha) novos.confirmacao = 'A confirmação não é igual à nova senha. Digite de novo.'
    setErros(novos)
    if (Object.keys(novos).length > 0) return focarPrimeiro(novos)

    trocar.mutate(
      { senhaAtual, novaSenha },
      {
        onSuccess: () => {
          notificar('sessao', { tipo: 'sucesso', titulo: 'Senha trocada.', descricao: 'Use a nova senha nos próximos acessos.' })
          navegar('/') // o mural é a página inicial; ele dá o foco ao próprio título
        },
        onError: (erro) => {
          const falha = erro instanceof ErroApi ? erro : new ErroApi('inesperado', null, MENSAGENS.inesperado)
          const doCampo: Erros = { senhaAtual: falha.doCampo('senhaAtual'), novaSenha: falha.doCampo('novaSenha') }
          if (doCampo.senhaAtual || doCampo.novaSenha) {
            setErros(doCampo)
            focarPrimeiro(doCampo)
          } else if (falha.tipo !== 'nao-autenticado') {
            notificar('sessao', { tipo: 'erro', titulo: 'Não foi possível trocar a senha', descricao: falha.message })
          }
          // As senhas não ficam no formulário depois de uma falha.
          setSenhaAtual('')
          setNovaSenha('')
          setConfirmacao('')
          trocar.reset()
        },
      },
    )
  }

  return (
    <Moldura direita={<MenuDaConta usuario={usuario.usuario} roles={usuario.roles} imagem={usuario.imagem} saindo={sair.isPending} aoSair={() => sair.mutate()} />}>
      <div className={estilos.area}>
        <h1 ref={refTitulo} tabIndex={-1} className={estilos.titulo}>
          Troque sua senha
        </h1>
        <p className={estilos.texto}>
          Você entrou com uma senha temporária. Para continuar, crie uma senha só sua, com pelo menos 12 caracteres. Ela
          não pode ser igual ao seu nome de usuário.
        </p>
        <form className={estilos.formulario} onSubmit={enviar} noValidate>
          <Campo ref={refSenhaAtual} id="senha-atual" name="senhaAtual" type="password" rotulo="Senha temporária" value={senhaAtual}
            onChange={(e) => setSenhaAtual(e.target.value)} erro={erros.senhaAtual} autoComplete="current-password" maxLength={200} required />
          <Campo ref={refNovaSenha} id="nova-senha" name="novaSenha" type="password" rotulo="Nova senha" value={novaSenha}
            onChange={(e) => setNovaSenha(e.target.value)} erro={erros.novaSenha} autoComplete="new-password" maxLength={200} required />
          <Campo ref={refConfirmacao} id="confirmacao" name="confirmacao" type="password" rotulo="Confirme a nova senha" value={confirmacao}
            onChange={(e) => setConfirmacao(e.target.value)} erro={erros.confirmacao} autoComplete="new-password" maxLength={200} required />
          <Botao type="submit" carregando={trocar.isPending} textoCarregando="Trocando…">
            Trocar senha
          </Botao>
        </form>
      </div>
    </Moldura>
  )
}
