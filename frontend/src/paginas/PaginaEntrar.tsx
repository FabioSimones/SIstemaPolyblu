import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { ErroApi, MENSAGENS } from '../api/cliente'
import { Botao } from '../componentes/Botao'
import { Campo } from '../componentes/Campo'
import { Marca } from '../componentes/Marca'
import { fecharNotificacoes, notificar } from '../componentes/Notificacoes'
import { caminhoDeRetornoSeguro } from '../sessao/retorno'
import { useEntrar, useMotivoDeSaida, useSessao, type MotivoDeSaida } from '../sessao/Sessao'
import imagemDaMarca from '../assets/fotos/forro-pvc-ilustrativo.png'
import estilos from './PaginaEntrar.module.css'

type ErrosDosCampos = { usuario?: string; senha?: string }

export function PaginaEntrar() {
  const [parametros] = useSearchParams()
  const retorno = caminhoDeRetornoSeguro(parametros.get('retorno'))
  const navegar = useNavigate()
  const sessao = useSessao()
  const motivo = useMotivoDeSaida()
  const entrar = useEntrar()

  const [usuario, setUsuario] = useState('')
  const [senha, setSenha] = useState('')
  const [erros, setErros] = useState<ErrosDosCampos>({})
  const refUsuario = useRef<HTMLInputElement>(null)
  const refSenha = useRef<HTMLInputElement>(null)
  const refTitulo = useRef<HTMLHeadingElement>(null)
  // Trava síncrona contra envio duplicado (o estado da operação só muda depois da renderização).
  const enviando = useRef(false)

  useEffect(() => {
    document.title = 'Entrar — Polyline'
  }, [])

  // Ao chegar depois de sair ou de a sessão expirar, o foco vai para o título e o motivo vem numa notificação.
  // A referência evita repetir a notificação quando o efeito roda de novo (StrictMode) para o mesmo motivo.
  const motivoAvisado = useRef<MotivoDeSaida>(null)
  useEffect(() => {
    if (!motivo || motivoAvisado.current === motivo) return
    motivoAvisado.current = motivo
    refTitulo.current?.focus()
    notificar('sessao', motivo === 'saiu' ? { tipo: 'sucesso', titulo: 'Você saiu do Polyline.' } : { tipo: 'informacao', titulo: 'Sessão expirada', descricao: MENSAGENS['nao-autenticado'] })
  }, [motivo])

  if (sessao.data) return <Navigate to={retorno} replace />

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (enviando.current || entrar.isPending) return // impede envio duplicado

    const novosErros: ErrosDosCampos = {}
    if (usuario.trim() === '') novosErros.usuario = 'Informe o usuário.'
    if (senha === '') novosErros.senha = 'Informe a senha.'
    setErros(novosErros)
    if (novosErros.usuario) {
      refUsuario.current?.focus()
      return
    }
    if (novosErros.senha) {
      refSenha.current?.focus()
      return
    }

    enviando.current = true
    entrar.mutate(
      { usuario: usuario.trim(), senha },
      {
        onSettled: () => {
          enviando.current = false
        },
        onSuccess: () => {
          fecharNotificacoes('sessao') // um erro anterior ou o "Você saiu" não acompanham a pessoa para dentro
          setSenha('')
          entrar.reset()
          navegar(retorno, { replace: true })
        },
        onError: (erro) => {
          const falha = erro instanceof ErroApi ? erro : new ErroApi('inesperado', null, MENSAGENS.inesperado)
          const bloqueio = falha.tipo === 'credenciais' ? ' Depois de 5 tentativas erradas seguidas, o acesso fica bloqueado por 5 minutos.' : ''
          notificar('sessao', { tipo: 'erro', titulo: tituloDoErro(falha), descricao: falha.message + bloqueio })
          // A senha não fica no formulário nem na operação de login depois de uma falha; o foco volta para ela.
          setSenha('')
          entrar.reset()
          refSenha.current?.focus()
        },
      },
    )
  }

  return (
    <div className={estilos.pagina}>
      <aside className={estilos.marcaPainel}>
        {/* Imagem ilustrativa gerada por IA, decorativa; origem em assets/fotos/ORIGEM.md. */}
        <img className={estilos.foto} src={imagemDaMarca} alt="" width={1122} height={1402} fetchPriority="high" />
        <div className={estilos.marcaTopo}>
          <Marca variante="clara" />
          {import.meta.env.DEV && <span className={estilos.ambiente}>Desenvolvimento</span>}
        </div>
        <p className={estilos.lema}>Gestão de processos industriais de PVC</p>
      </aside>

      <main className={estilos.lado}>
        <section className={estilos.painel} aria-labelledby="titulo-entrar">
          <h1 id="titulo-entrar" ref={refTitulo} tabIndex={-1} className={estilos.titulo}>
            Entrar
          </h1>
          <p className={estilos.instrucao}>Informe seu usuário e sua senha.</p>

          <form className={estilos.formulario} onSubmit={enviar} noValidate>
            <Campo
              ref={refUsuario}
              id="usuario"
              name="usuario"
              rotulo="Usuário"
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              erro={erros.usuario}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={100}
              required
            />
            <Campo
              ref={refSenha}
              id="senha"
              name="senha"
              type="password"
              rotulo="Senha"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              erro={erros.senha}
              autoComplete="current-password"
              maxLength={200}
              required
            />
            <Botao type="submit" carregando={entrar.isPending} textoCarregando="Entrando…" className={estilos.enviar}>
              Entrar
            </Botao>
          </form>
        </section>
      </main>
    </div>
  )
}

function tituloDoErro(erro: ErroApi): string {
  switch (erro.tipo) {
    case 'credenciais':
      return 'Não foi possível entrar'
    case 'csrf':
      return 'Proteção da página expirada'
    case 'indisponivel':
      return 'Servidor indisponível'
    default:
      return 'Não foi possível entrar'
  }
}
