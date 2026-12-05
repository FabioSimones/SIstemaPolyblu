import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import type { UsuarioAutenticado } from '../../api/autenticacao'
import { ErroApi } from '../../api/cliente'
import { enviarFoto, escolherAvatar, removerImagem, type IdDoAvatar, type Imagem } from '../../api/conta'
import { CHAVE_MURAL } from '../../api/mural'
import { AVATARES, avatarPorId } from '../../componentes/avatares'
import { Botao } from '../../componentes/Botao'
import { Campo } from '../../componentes/Campo'
import { Confirmacao } from '../../componentes/Confirmacao'
import { notificar } from '../../componentes/Notificacoes'
import { Retrato } from '../../componentes/Retrato'
import { CHAVE_SESSAO } from '../../sessao/consultas'
import { useSessao } from '../../sessao/Sessao'
import formularios from '../Formularios.module.css'
import { LIMITES_DE_IMAGEM, conferirArquivo, mensagemDoEnvio } from './imagens'
import estilos from './ImagemDoPerfil.module.css'

function descricao(imagem: Imagem) {
  if (imagem.tipo === 'foto') return 'Foto enviada por você.'
  if (imagem.tipo === 'avatar') return `Avatar “${avatarPorId(imagem.avatar)?.nome ?? imagem.avatar}”.`
  return 'Imagem padrão: a inicial do seu nome de usuário.'
}

/**
 * Imagem da própria conta (qualquer perfil): escolher um avatar, enviar uma foto ou voltar à padrão. A imagem aparece
 * no controle de conta e no mural. Não altera perfil nem dados cadastrais e não encerra sessões.
 */
export function PaginaImagemDoPerfil() {
  const sessao = useSessao().data
  const consultas = useQueryClient()
  const refTitulo = useRef<HTMLHeadingElement>(null)
  const refArquivo = useRef<HTMLInputElement>(null)
  const refAvatares = useRef<HTMLFieldSetElement>(null)
  const imagem = sessao?.imagem ?? { tipo: 'padrao' }
  // Avatar em uso (gravado) e avatar marcado na lista: diferentes enquanto a escolha não foi aplicada.
  const emUso = imagem.tipo === 'avatar' ? imagem.avatar : ''
  const [avatar, setAvatar] = useState<IdDoAvatar | ''>(emUso)
  const pendente = avatar !== '' && avatar !== emUso ? avatarPorId(avatar) : undefined
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [erros, setErros] = useState<{ avatar?: string | undefined; arquivo?: string | undefined }>({})
  const [confirmando, setConfirmando] = useState(false)

  useLayoutEffect(() => {
    document.title = 'Imagem do perfil — Polyline'
    refTitulo.current?.focus()
  }, [])

  /** Grava a nova imagem na sessão em cache (cabeçalho) e atualiza o mural, onde a pessoa pode aparecer. */
  function aplicar(nova: Imagem, titulo: string, descricao = 'A nova imagem já aparece no controle da conta e no mural.') {
    consultas.setQueryData<UsuarioAutenticado | null>(CHAVE_SESSAO, (s) => (s ? { ...s, imagem: nova } : s))
    void consultas.invalidateQueries({ queryKey: CHAVE_MURAL })
    setErros({})
    // A lista volta a marcar só o avatar em uso: nenhum depois de foto ou remoção.
    setAvatar(nova.tipo === 'avatar' ? nova.avatar : '')
    notificar('imagem-do-perfil', { tipo: 'sucesso', titulo, descricao })
  }

  function falhou(erro: unknown, campo: 'avatar' | 'arquivo') {
    const doCampo = erro instanceof ErroApi ? erro.doCampo(campo) : undefined
    if (doCampo) {
      setErros({ [campo]: doCampo })
      if (campo === 'arquivo') refArquivo.current?.focus()
      else refAvatares.current?.querySelector<HTMLInputElement>('input:checked, input')?.focus()
      return
    }
    notificar('imagem-do-perfil', { tipo: 'erro', titulo: 'Não foi possível mudar a imagem', descricao: mensagemDoEnvio(erro) })
  }

  const usarAvatar = useMutation({
    mutationFn: escolherAvatar,
    onSuccess: (nova) => aplicar(nova, 'Avatar escolhido.'),
    onError: (erro) => falhou(erro, 'avatar'),
  })
  const enviar = useMutation({
    mutationFn: enviarFoto,
    onSuccess: (nova) => {
      setArquivo(null)
      if (refArquivo.current) refArquivo.current.value = ''
      aplicar(nova, 'Foto enviada.')
    },
    onError: (erro) => falhou(erro, 'arquivo'),
  })
  const remover = useMutation({
    mutationFn: removerImagem,
    onSuccess: (nova) => aplicar(nova, 'Imagem removida.', 'Sua conta voltou à imagem padrão.'),
    onError: (erro) => notificar('imagem-do-perfil', { tipo: 'erro', titulo: 'Não foi possível remover a imagem', descricao: mensagemDoEnvio(erro) }),
    onSettled: () => setConfirmando(false),
  })

  function enviarAvatar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (usarAvatar.isPending) return
    if (avatar === '') {
      setErros({ avatar: 'Escolha um dos avatares.' })
      refAvatares.current?.querySelector<HTMLInputElement>('input')?.focus()
      return
    }
    usarAvatar.mutate(avatar)
  }

  function enviarArquivo(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (enviar.isPending) return
    const problema = conferirArquivo(arquivo)
    if (problema || !arquivo) {
      setErros({ arquivo: problema })
      refArquivo.current?.focus()
      return
    }
    enviar.mutate(arquivo)
  }

  if (!sessao) return null
  return (
    <div className={formularios.area}>
      <h1 ref={refTitulo} tabIndex={-1} className={formularios.titulo}>
        Imagem do perfil
      </h1>
      <p className={formularios.texto}>
        Escolha um avatar ou envie uma foto. A imagem aparece no controle da sua conta e no mural. Mudar a imagem não altera
        seu perfil nem seus dados cadastrais e não encerra suas sessões.
      </p>

      <section className={formularios.secao} aria-labelledby="titulo-imagem-atual">
        <h2 id="titulo-imagem-atual" className={formularios.subtitulo}>
          Imagem atual
        </h2>
        <div className={estilos.atual}>
          <Retrato imagem={imagem} nome={sessao.usuario} tamanho={6} />
          <p className={formularios.texto}>{descricao(imagem)}</p>
        </div>
        {imagem.tipo !== 'padrao' && (
          <div className={formularios.acoes}>
            <Botao type="button" variante="secundario" onClick={() => setConfirmando(true)}>
              Remover imagem
            </Botao>
          </div>
        )}
      </section>

      <section className={formularios.secao} aria-labelledby="titulo-avatar">
        <h2 id="titulo-avatar" className={formularios.subtitulo}>
          Avatar
        </h2>
        <form className={estilos.formulario} onSubmit={enviarAvatar} noValidate>
          <fieldset ref={refAvatares} className={formularios.grupo} aria-describedby={erros.avatar ? 'avatar-erro' : undefined}>
            <legend className="visualmente-oculto">Escolha um avatar</legend>
            {erros.avatar && (
              <p id="avatar-erro" className={formularios.erroSelecao}>
                <span className="visualmente-oculto">Erro:</span> {erros.avatar}
              </p>
            )}
            <div className={estilos.avatares}>
              {AVATARES.map((a) => (
                <label key={a.id} className={estilos.opcao}>
                  <input type="radio" name="avatar" value={a.id} checked={avatar === a.id} onChange={() => setAvatar(a.id)}
                    aria-describedby={a.id === emUso ? 'avatar-em-uso' : undefined} />
                  <img src={a.url} alt="" width={64} height={64} />
                  <span>{a.nome}</span>
                  {/* Fora do nome do rádio (que é só o nome do avatar); anunciado como descrição dele. */}
                  {a.id === emUso && (
                    <span id="avatar-em-uso" className={estilos.emUso} aria-hidden="true">
                      Em uso
                    </span>
                  )}
                </label>
              ))}
            </div>
          </fieldset>
          <div className={formularios.acoes}>
            <Botao type="submit" carregando={usarAvatar.isPending} textoCarregando="Salvando…">
              Usar este avatar
            </Botao>
            {/* Sempre no DOM (região viva); vazia, não ocupa linha própria no formulário. */}
            <p role="status" className={formularios.dica}>
              {pendente && `“${pendente.nome}” ainda não está em uso. Para aplicar, use “Usar este avatar”.`}
            </p>
          </div>
        </form>
      </section>

      <section className={formularios.secao} aria-labelledby="titulo-foto">
        <h2 id="titulo-foto" className={formularios.subtitulo}>
          Foto
        </h2>
        <form className={formularios.formulario} onSubmit={enviarArquivo} noValidate>
          <Campo ref={refArquivo} id="foto-do-perfil" name="arquivo" type="file" accept="image/jpeg,image/png" rotulo="Foto (JPEG ou PNG)"
            erro={erros.arquivo} descritoPor="foto-do-perfil-dica" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
          <p id="foto-do-perfil-dica" className={formularios.dica}>
            {LIMITES_DE_IMAGEM} A foto é recortada ao centro, em quadrado. Uma foto nova substitui a imagem atual.
          </p>
          <div className={formularios.acoes}>
            <Botao type="submit" variante="secundario" carregando={enviar.isPending} textoCarregando="Enviando…">
              Enviar foto
            </Botao>
          </div>
        </form>
      </section>

      <Confirmacao
        aberta={confirmando}
        titulo="Remover a imagem do perfil?"
        rotuloConfirmar="Remover imagem"
        textoConfirmando="Removendo…"
        confirmando={remover.isPending}
        aoCancelar={() => setConfirmando(false)}
        aoConfirmar={() => remover.mutate()}
      >
        <p>Sua conta volta à imagem padrão, com a inicial do seu nome de usuário.</p>
        {imagem.tipo === 'foto' && <p>A foto enviada é apagada do sistema.</p>}
      </Confirmacao>
    </div>
  )
}
