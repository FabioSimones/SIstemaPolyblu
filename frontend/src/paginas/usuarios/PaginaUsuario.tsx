import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { ErroApi } from '../../api/cliente'
import {
  alterarDadosPessoais,
  alterarNomeDeUsuario,
  alterarPerfil,
  alterarSituacao,
  definirSenhaTemporaria,
  historicoDoUsuario,
  obterUsuario,
  perfisAtribuiveis,
  type EventoDoUsuario,
  type UsuarioDetalhe,
} from '../../api/usuarios'
import { Botao } from '../../componentes/Botao'
import { Campo } from '../../componentes/Campo'
import { Confirmacao } from '../../componentes/Confirmacao'
import { notificar } from '../../componentes/Notificacoes'
import estilos from '../Formularios.module.css'
import { CHAVE_USUARIOS, Carregando, FalhaAoCarregar, Situacao, Titulo, mensagemDe } from './comum'
import {
  CamposDadosPessoais,
  NAO_INFORMADO,
  aparados,
  camposDe,
  errosLocais,
  camposDoHistorico,
  focarPrimeiroErro,
  formatarData,
  formatarTelefone,
  type ErrosPessoais,
} from './DadosPessoais'
import { SelecaoDePerfil } from './PaginaNovoUsuario'

const DATA = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

const DESCRICAO: Record<EventoDoUsuario['acao'], (e: EventoDoUsuario) => string> = {
  CADASTRO: (e) => `Cadastro com o perfil ${e.para}`,
  ALTERACAO_DO_USUARIO: (e) => `Nome de usuário: ${e.de} → ${e.para}`,
  TROCA_DE_PERFIL: (e) => `Perfil: ${e.de} → ${e.para}`,
  INATIVACAO: () => 'Inativação',
  REATIVACAO: () => 'Reativação',
  SENHA_TEMPORARIA: () => 'Senha temporária definida',
  TROCA_DE_SENHA: () => 'Troca da própria senha',
  ALTERACAO_DOS_DADOS_PESSOAIS: (e) => `Dados pessoais alterados: ${camposDoHistorico(e.para)}`,
}

/** Valor dos dados pessoais na ficha: "Não informado" em tom secundário quando falta (contas anteriores). */
function Valor({ texto }: { texto: string | null }) {
  return texto ? <dd>{texto}</dd> : <dd className={estilos.naoInformado}>{NAO_INFORMADO}</dd>
}

/**
 * Detalhe de uma conta: dados, dados pessoais, nome de usuário, perfil, situação (Inativar/Reativar com confirmação),
 * senha temporária e histórico. Cada alteração envia a versão lida (os dados pessoais têm a sua); se outra pessoa
 * alterou antes, a API recusa e a tela recarrega.
 */
export function PaginaUsuario() {
  const { id = '' } = useParams()
  const chave = [...CHAVE_USUARIOS, id]
  const conta = useQuery({ queryKey: chave, queryFn: ({ signal }) => obterUsuario(id, signal) })

  if (conta.isPending) return <Carregando texto="Carregando usuário…" />
  if (conta.isError) {
    return (
      <div className={estilos.area}>
        <Titulo janela="Usuário">Usuário</Titulo>
        <FalhaAoCarregar erro={conta.error} tentando={conta.isFetching} aoTentar={() => void conta.refetch()} />
      </div>
    )
  }
  // Nova versão (gravação própria ou recarga depois de conflito): os formulários recomeçam com os dados do servidor.
  const { id: idDaConta, versao, dadosPessoais } = conta.data
  return <DetalheDoUsuario key={`${idDaConta}-${versao}-${dadosPessoais.versao}`} dados={conta.data} chave={chave} recarregar={() => void conta.refetch()} />
}

function DetalheDoUsuario({ dados, chave, recarregar }: { dados: UsuarioDetalhe; chave: string[]; recarregar: () => void }) {
  const consultas = useQueryClient()
  const historico = useQuery({ queryKey: [...chave, 'historico'], queryFn: ({ signal }) => historicoDoUsuario(String(dados.id), signal) })
  const perfis = useQuery({ queryKey: [...CHAVE_USUARIOS, 'perfis'], queryFn: ({ signal }) => perfisAtribuiveis(signal) })

  const [nome, setNome] = useState(dados.usuario)
  const [perfil, setPerfil] = useState(dados.perfis.length === 1 ? (dados.perfis[0] ?? '') : '')
  const [senha, setSenha] = useState('')
  const [erros, setErros] = useState<{ usuario?: string | undefined; perfil?: string | undefined; senhaTemporaria?: string | undefined }>({})
  const [confirmando, setConfirmando] = useState(false)
  const [pessoais, setPessoais] = useState(() => camposDe(dados.dadosPessoais))
  const [errosPessoais, setErrosPessoais] = useState<ErrosPessoais>({})
  // Nome completo e nascimento já informados não podem ser apagados (contas anteriores podem ficar sem eles).
  const obrigatorios = { nomeCompleto: dados.dadosPessoais.nomeCompleto !== null, dataNascimento: dados.dadosPessoais.dataNascimento !== null }

  /** Operação sobre a conta: grava a resposta (nova versão), atualiza lista e histórico e avisa o resultado. */
  function useAlteracao<V>(fn: (u: UsuarioDetalhe, v: V) => Promise<UsuarioDetalhe>, sucesso: (u: UsuarioDetalhe) => string, campo?: 'usuario' | 'perfil' | 'senhaTemporaria') {
    return useMutation({
      gcTime: 0,
      mutationFn: (v: V) => fn(dados, v),
      onSuccess: (atualizada) => {
        void consultas.invalidateQueries({ queryKey: [...chave, 'historico'] })
        void consultas.invalidateQueries({ queryKey: CHAVE_USUARIOS, exact: true })
        notificar('usuarios', { tipo: 'sucesso', titulo: sucesso(atualizada) })
        consultas.setQueryData(chave, atualizada)
      },
      onError: (erro) => {
        const doCampo = campo && erro instanceof ErroApi ? erro.doCampo(campo) : undefined
        if (doCampo) {
          setErros({ [campo as string]: doCampo })
          return
        }
        notificar('usuarios', { tipo: 'erro', titulo: 'Não foi possível salvar', descricao: mensagemDe(erro) })
        // Versão desatualizada ou conta fora de alcance: recarrega o que está no servidor.
        if (erro instanceof ErroApi && (erro.tipo === 'conflito' || erro.tipo === 'nao-encontrado')) recarregar()
      },
    })
  }

  const renomear = useAlteracao((u, novo: string) => alterarNomeDeUsuario(u.id, novo, u.versao), (u) => `Nome de usuário alterado para ${u.usuario}.`, 'usuario')
  const trocarPerfil = useAlteracao((u, p: string) => alterarPerfil(u.id, p, u.versao), (u) => `Perfil de ${u.usuario} alterado para ${u.perfis.join(', ')}.`, 'perfil')
  const situacao = useAlteracao(
    (u, s: 'Ativo' | 'Inativo') => alterarSituacao(u.id, s, u.versao),
    (u) => (u.situacao === 'Inativo' ? `Usuário ${u.usuario} inativado.` : `Usuário ${u.usuario} reativado.`),
  )
  const senhaTemporaria = useAlteracao(
    (u, s: string) => definirSenhaTemporaria(u.id, s, u.versao),
    (u) => `Senha temporária definida para ${u.usuario}.`,
    'senhaTemporaria',
  )

  const salvarPessoais = useMutation({
    gcTime: 0,
    mutationFn: () => alterarDadosPessoais(dados.id, aparados(pessoais), dados.dadosPessoais.versao),
    onSuccess: (atualizada) => {
      void consultas.invalidateQueries({ queryKey: [...chave, 'historico'] })
      void consultas.invalidateQueries({ queryKey: CHAVE_USUARIOS, exact: true })
      notificar('usuarios', { tipo: 'sucesso', titulo: `Dados pessoais de ${atualizada.usuario} salvos.` })
      consultas.setQueryData(chave, atualizada)
    },
    onError: (erro) => {
      if (erro instanceof ErroApi && erro.erros.some((e) => e.campo && e.campo !== 'versao')) {
        const doCampo: ErrosPessoais = {
          nomeCompleto: erro.doCampo('nomeCompleto'),
          apelido: erro.doCampo('apelido'),
          dataNascimento: erro.doCampo('dataNascimento'),
          email: erro.doCampo('email'),
          telefone: erro.doCampo('telefone'),
        }
        setErrosPessoais(doCampo)
        focarPrimeiroErro(doCampo)
        return
      }
      notificar('usuarios', { tipo: 'erro', titulo: 'Não foi possível salvar', descricao: mensagemDe(erro) })
      if (erro instanceof ErroApi && (erro.tipo === 'conflito' || erro.tipo === 'nao-encontrado')) recarregar()
    },
  })

  function salvarDadosPessoais(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const novos = errosLocais(pessoais, obrigatorios)
    setErrosPessoais(novos)
    if (focarPrimeiroErro(novos)) return
    if (!salvarPessoais.isPending) salvarPessoais.mutate()
  }

  const inativar = dados.situacao === 'Ativo'
  const acaoSituacao = inativar ? 'Inativar' : 'Reativar'

  function salvarNome(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (nome.trim() === '') return setErros({ usuario: 'Informe o nome de usuário.' })
    if (!renomear.isPending) renomear.mutate(nome.trim())
  }

  function salvarPerfil(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (perfil === '') return setErros({ perfil: 'Escolha o perfil.' })
    if (!trocarPerfil.isPending) trocarPerfil.mutate(perfil)
  }

  function salvarSenha(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (senha === '') return setErros({ senhaTemporaria: 'Informe a senha temporária.' })
    if (senhaTemporaria.isPending) return
    senhaTemporaria.mutate(senha, { onSettled: () => setSenha('') })
  }

  return (
    <div className={estilos.area}>
      <Link to="/administracao/usuarios" className={estilos.voltar}>
        ← Usuários
      </Link>
      <Titulo janela={dados.usuario}>{dados.usuario}</Titulo>

      <dl className={estilos.dados}>
        <dt>Nome completo</dt>
        <Valor texto={dados.dadosPessoais.nomeCompleto} />
        <dt>Apelido</dt>
        <Valor texto={dados.dadosPessoais.apelido} />
        <dt>Data de nascimento</dt>
        <Valor texto={dados.dadosPessoais.dataNascimento && formatarData(dados.dadosPessoais.dataNascimento)} />
        <dt>E-mail</dt>
        <Valor texto={dados.dadosPessoais.email} />
        <dt>Telefone</dt>
        <Valor texto={dados.dadosPessoais.telefone && formatarTelefone(dados.dadosPessoais.telefone)} />
        <dt>Perfil</dt>
        <dd>{dados.perfis.join(', ') || 'Sem perfil'}</dd>
        <dt>Situação</dt>
        <dd>
          <Situacao valor={dados.situacao} />
        </dd>
        <dt>Senha</dt>
        <dd>{dados.trocaDeSenhaPendente ? 'Temporária: troca pendente no próximo acesso' : 'Definida pela pessoa'}</dd>
        <dt>Cadastro</dt>
        <dd>{DATA.format(new Date(dados.criadoEm))}</dd>
      </dl>

      <section className={estilos.secao} aria-labelledby="titulo-dados-pessoais">
        <h2 id="titulo-dados-pessoais" className={estilos.subtitulo}>
          Dados pessoais
        </h2>
        <form className={estilos.formulario} onSubmit={salvarDadosPessoais} noValidate>
          <CamposDadosPessoais valores={pessoais} aoMudar={setPessoais} erros={errosPessoais} obrigatorios={obrigatorios}
            rotuladoPor="titulo-dados-pessoais" />
          <p className={estilos.dica}>Salvar os dados pessoais não encerra as sessões abertas desta conta.</p>
          <div className={estilos.acoes}>
            <Botao type="submit" variante="secundario" carregando={salvarPessoais.isPending} textoCarregando="Salvando…">
              Salvar dados pessoais
            </Botao>
          </div>
        </form>
      </section>

      <section className={estilos.secao} aria-labelledby="titulo-situacao">
        <h2 id="titulo-situacao" className={estilos.subtitulo}>
          Situação
        </h2>
        <p className={estilos.dica}>
          {inativar
            ? 'Inativar impede a entrada e encerra as sessões abertas. A conta e o histórico são mantidos.'
            : 'Reativar permite entrar de novo com a senha atual. Sessões antigas não voltam.'}
        </p>
        <div className={estilos.acoes}>
          <Botao type="button" variante="secundario" onClick={() => setConfirmando(true)}>
            {acaoSituacao}
          </Botao>
        </div>
      </section>

      <section className={estilos.secao} aria-labelledby="titulo-perfil">
        <h2 id="titulo-perfil" className={estilos.subtitulo}>
          Perfil
        </h2>
        <form className={estilos.formulario} onSubmit={salvarPerfil} noValidate>
          {perfis.data ? <SelecaoDePerfil rotulo="Novo perfil" valor={perfil} aoMudar={setPerfil} perfis={perfis.data} erro={erros.perfil} /> : <Carregando texto="Carregando perfis…" />}
          <p className={estilos.dica}>Trocar o perfil encerra as sessões abertas desta conta.</p>
          <div className={estilos.acoes}>
            <Botao type="submit" variante="secundario" carregando={trocarPerfil.isPending} textoCarregando="Salvando…">
              Trocar perfil
            </Botao>
          </div>
        </form>
      </section>

      <section className={estilos.secao} aria-labelledby="titulo-nome">
        <h2 id="titulo-nome" className={estilos.subtitulo}>
          Nome de usuário
        </h2>
        <form className={estilos.formulario} onSubmit={salvarNome} noValidate>
          <Campo id="nome-usuario" rotulo="Nome de usuário" value={nome} onChange={(e) => setNome(e.target.value)} erro={erros.usuario}
            autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={100} />
          <p className={estilos.dica}>A pessoa passa a entrar com o novo nome; as sessões abertas são encerradas.</p>
          <div className={estilos.acoes}>
            <Botao type="submit" variante="secundario" carregando={renomear.isPending} textoCarregando="Salvando…">
              Salvar nome
            </Botao>
          </div>
        </form>
      </section>

      <section className={estilos.secao} aria-labelledby="titulo-senha">
        <h2 id="titulo-senha" className={estilos.subtitulo}>
          Senha temporária
        </h2>
        <form className={estilos.formulario} onSubmit={salvarSenha} noValidate>
          <Campo id="nova-senha-temporaria" type="password" rotulo="Nova senha temporária" value={senha} onChange={(e) => setSenha(e.target.value)}
            erro={erros.senhaTemporaria} autoComplete="new-password" maxLength={200} />
          <p className={estilos.dica}>Para quem esqueceu a senha. Encerra as sessões abertas e exige a troca no próximo acesso.</p>
          <div className={estilos.acoes}>
            <Botao type="submit" variante="secundario" carregando={senhaTemporaria.isPending} textoCarregando="Salvando…">
              Definir senha temporária
            </Botao>
          </div>
        </form>
      </section>

      <section className={estilos.secao} aria-labelledby="titulo-historico">
        <h2 id="titulo-historico" className={estilos.subtitulo}>
          Histórico
        </h2>
        {historico.isPending && <Carregando texto="Carregando histórico…" />}
        {historico.isError && <p className={estilos.texto}>{mensagemDe(historico.error)}</p>}
        {historico.data?.length === 0 && <p className={estilos.vazio}>Nenhuma ação administrativa registrada para esta conta.</p>}
        {historico.data && historico.data.length > 0 && (
          <ol className={estilos.historico}>
            {historico.data.map((e) => (
              <li key={e.id}>
                <span>
                  {DESCRICAO[e.acao](e)} <span className={estilos.dica}>por {e.autor}</span>
                </span>
                <time dateTime={e.ocorridoEm}>{DATA.format(new Date(e.ocorridoEm))}</time>
              </li>
            ))}
          </ol>
        )}
      </section>

      <Confirmacao
        aberta={confirmando}
        titulo={`${acaoSituacao} ${dados.usuario}?`}
        rotuloConfirmar={acaoSituacao}
        textoConfirmando={inativar ? 'Inativando…' : 'Reativando…'}
        confirmando={situacao.isPending}
        aoCancelar={() => setConfirmando(false)}
        aoConfirmar={() =>
          situacao.mutate(inativar ? 'Inativo' : 'Ativo', {
            onSettled: () => setConfirmando(false),
          })
        }
      >
        {inativar ? (
          <>
            <p>A pessoa não vai conseguir entrar, e as sessões abertas dela serão encerradas.</p>
            <p>A conta e o histórico continuam guardados. Você pode reativá-la depois.</p>
          </>
        ) : (
          <p>A pessoa volta a entrar com a senha atual. Sessões abertas antes da inativação não voltam.</p>
        )}
      </Confirmacao>
    </div>
  )
}
