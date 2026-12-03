import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useRef, useState, type FormEvent, type Ref } from 'react'
import { Link, useNavigate } from 'react-router'
import { ErroApi } from '../../api/cliente'
import { cadastrarUsuario, perfisAtribuiveis } from '../../api/usuarios'
import { Botao } from '../../componentes/Botao'
import { Campo } from '../../componentes/Campo'
import { notificar } from '../../componentes/Notificacoes'
import estilos from '../Formularios.module.css'
import { CHAVE_USUARIOS, Carregando, FalhaAoCarregar, Titulo, mensagemDe } from './comum'
import { CAMPOS_VAZIOS, CamposDadosPessoais, aparados, errosLocais, focarPrimeiroErro, type ErrosPessoais } from './DadosPessoais'

/** Decisão de 2026-12-02: nome completo e data de nascimento obrigatórios no cadastro novo. */
const NOVA_CONTA = { nomeCompleto: true, dataNascimento: true }

type Erros = { usuario?: string | undefined; perfil?: string | undefined; senhaTemporaria?: string | undefined } & ErrosPessoais

/** Seleção de perfil com os perfis que o gestor pode atribuir (vindos da API). */
export function SelecaoDePerfil({ valor, aoMudar, perfis, erro, rotulo = 'Perfil', ref }: {
  ref?: Ref<HTMLSelectElement>
  valor: string
  aoMudar: (perfil: string) => void
  perfis: string[]
  erro?: string | undefined
  rotulo?: string
}) {
  const id = useId()
  return (
    <div className={estilos.selecao}>
      <label htmlFor={id}>{rotulo}</label>
      {erro && (
        <p id={`${id}-erro`} className={estilos.erroSelecao}>
          <span className="visualmente-oculto">Erro:</span> {erro}
        </p>
      )}
      <select ref={ref} id={id} value={valor} onChange={(e) => aoMudar(e.target.value)} aria-invalid={erro ? true : undefined} aria-describedby={erro ? `${id}-erro` : undefined}>
        <option value="">Escolha o perfil</option>
        {perfis.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>
    </div>
  )
}

export function PaginaNovoUsuario() {
  const navegar = useNavigate()
  const consultas = useQueryClient()
  const perfis = useQuery({ queryKey: [...CHAVE_USUARIOS, 'perfis'], queryFn: ({ signal }) => perfisAtribuiveis(signal) })
  const [pessoais, setPessoais] = useState(CAMPOS_VAZIOS)
  const [usuario, setUsuario] = useState('')
  const [perfil, setPerfil] = useState('')
  const [senha, setSenha] = useState('')
  const [erros, setErros] = useState<Erros>({})
  const refUsuario = useRef<HTMLInputElement>(null)
  const refSenha = useRef<HTMLInputElement>(null)
  const refPerfil = useRef<HTMLSelectElement>(null)
  const cadastrar = useMutation({ mutationFn: cadastrarUsuario, gcTime: 0 })

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (cadastrar.isPending) return
    const novos: Erros = errosLocais(pessoais, NOVA_CONTA)
    if (usuario.trim() === '') novos.usuario = 'Informe o nome de usuário.'
    if (perfil === '') novos.perfil = 'Escolha o perfil.'
    if (senha === '') novos.senhaTemporaria = 'Informe a senha temporária.'
    setErros(novos)
    if (focarPrimeiroErro(novos)) return
    if (novos.usuario) return refUsuario.current?.focus()
    if (novos.perfil) return refPerfil.current?.focus()
    if (novos.senhaTemporaria) return refSenha.current?.focus()

    cadastrar.mutate(
      { ...aparados(pessoais), usuario: usuario.trim(), perfil, senhaTemporaria: senha },
      {
        onSuccess: (conta) => {
          void consultas.invalidateQueries({ queryKey: CHAVE_USUARIOS })
          notificar('usuarios', {
            tipo: 'sucesso',
            titulo: `Usuário ${conta.usuario} cadastrado.`,
            descricao: 'Entregue a senha temporária à pessoa. Ela vai trocá-la no primeiro acesso.',
          })
          navegar(`/administracao/usuarios/${conta.id}`)
        },
        onError: (erro) => {
          setSenha('') // a senha não fica no formulário depois de uma falha
          if (erro instanceof ErroApi && erro.erros.some((e) => e.campo)) {
            const doCampo: Erros = {
              nomeCompleto: erro.doCampo('nomeCompleto'),
              apelido: erro.doCampo('apelido'),
              dataNascimento: erro.doCampo('dataNascimento'),
              email: erro.doCampo('email'),
              telefone: erro.doCampo('telefone'),
              usuario: erro.doCampo('usuario'),
              perfil: erro.doCampo('perfil'),
              senhaTemporaria: erro.doCampo('senhaTemporaria'),
            }
            setErros(doCampo)
            if (focarPrimeiroErro(doCampo)) return
            if (doCampo.usuario) refUsuario.current?.focus()
            else if (doCampo.perfil) refPerfil.current?.focus()
            else refSenha.current?.focus()
          } else {
            notificar('usuarios', { tipo: 'erro', titulo: 'Não foi possível cadastrar', descricao: mensagemDe(erro) })
          }
        },
      },
    )
  }

  return (
    <div className={estilos.area}>
      <Link to="/administracao/usuarios" className={estilos.voltar}>
        ← Usuários
      </Link>
      <Titulo janela="Cadastrar usuário">Cadastrar usuário</Titulo>
      <p className={estilos.texto}>
        A conta nasce ativa, com a senha temporária que você definir. No primeiro acesso, a pessoa troca a senha antes de
        usar o sistema.
      </p>
      {perfis.isPending && <Carregando texto="Carregando perfis…" />}
      {perfis.isError && <FalhaAoCarregar erro={perfis.error} tentando={perfis.isFetching} aoTentar={() => void perfis.refetch()} />}
      {perfis.data && (
        <form className={estilos.formulario} onSubmit={enviar} noValidate>
          <CamposDadosPessoais valores={pessoais} aoMudar={setPessoais} erros={erros} obrigatorios={NOVA_CONTA} />
          <fieldset className={estilos.grupo}>
            <legend className={estilos.legenda}>Acesso</legend>
            <Campo ref={refUsuario} id="novo-usuario" rotulo="Nome de usuário" value={usuario} onChange={(e) => setUsuario(e.target.value)}
              erro={erros.usuario} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={100} required
              descritoPor="novo-usuario-dica" />
            <p id="novo-usuario-dica" className={estilos.dica}>
              Usado para entrar no sistema; diferente do nome completo. Letras sem acento, números, ponto, sublinhado ou hífen. Por
              exemplo: maria.souza
            </p>
            <SelecaoDePerfil ref={refPerfil} valor={perfil} aoMudar={setPerfil} perfis={perfis.data} erro={erros.perfil} />
            <Campo ref={refSenha} id="senha-temporaria" type="password" rotulo="Senha temporária" value={senha} onChange={(e) => setSenha(e.target.value)}
              erro={erros.senhaTemporaria} autoComplete="new-password" maxLength={200} required descritoPor="senha-temporaria-dica" />
            <p id="senha-temporaria-dica" className={estilos.dica}>
              Pelo menos 12 caracteres. Não é mostrada de novo depois do cadastro. No primeiro acesso, a pessoa escolhe a própria
              senha, que ninguém consegue consultar.
            </p>
          </fieldset>
          <Botao type="submit" carregando={cadastrar.isPending} textoCarregando="Cadastrando…">
            Cadastrar usuário
          </Botao>
        </form>
      )}
    </div>
  )
}
