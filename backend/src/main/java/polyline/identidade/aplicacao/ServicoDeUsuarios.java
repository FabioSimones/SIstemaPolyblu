package polyline.identidade.aplicacao;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import polyline.identidade.Role;
import polyline.identidade.infra.ContaDaSessao;
import polyline.identidade.infra.ContasJdbc;
import polyline.identidade.infra.ContasJdbc.Acao;
import polyline.identidade.infra.ContasJdbc.Conta;
import polyline.identidade.infra.ContasJdbc.DadosPessoais;
import polyline.identidade.infra.ContasJdbc.Evento;
import polyline.identidade.infra.UsuariosJdbc;
import polyline.plataforma.web.FalhaDeNegocio;
import polyline.plataforma.web.FalhaDeNegocio.ErroDeCampo;

/**
 * Administração de usuários com a {@link Hierarquia}. Sem exclusão física: inativação e reativação.
 *
 * <ul>
 *   <li>O gestor é relido do banco a cada operação (ativo, mesma versão da sessão, roles atuais).</li>
 *   <li>Conta fora da hierarquia responde como inexistente (404), inclusive no acesso direto por id e no histórico.</li>
 *   <li>A própria conta não é alterada por esta administração (403).</li>
 *   <li>Escritas em fila ({@link ContasJdbc#travarEscritas}), com pelo menos um Admin ativo garantido.</li>
 *   <li>Toda escrita exige a versão lida, muda a versão (encerrando as sessões da conta) e registra o evento. Exceção:
 *   os dados pessoais têm versão própria e alterá-los não encerra sessões.</li>
 * </ul>
 */
@Service
public class ServicoDeUsuarios {

	public static final String USUARIO_NAO_ENCONTRADO = "Usuário não encontrado entre as contas que você gerencia. Volte à lista e abra de novo.";
	public static final String PROPRIA_CONTA = "Sua própria conta não é alterada por esta tela. Peça a outro gestor.";
	public static final String SESSAO_DESATUALIZADA = "Sua conta mudou depois que você entrou. Saia e entre de novo para continuar.";
	public static final String ALTERADO_POR_OUTRA_PESSOA = "Outra pessoa alterou este usuário depois que você abriu a tela. Atualize e confira antes de salvar de novo.";
	public static final String ULTIMO_ADMIN = "É preciso manter pelo menos um Admin ativo. Dê o perfil Admin a outra conta antes.";
	public static final String USUARIO_EM_USO = "Este nome de usuário já está em uso. Escolha outro.";
	public static final String INFORME_O_USUARIO = "Informe o nome de usuário.";
	public static final String USUARIO_INVALIDO = "Use até 100 letras sem acento, números, ponto, sublinhado ou hífen, sem espaços, no nome de usuário.";
	public static final String INFORME_O_PERFIL = "Informe o perfil: Admin, Gerente, Supervisor, Operador ou Ajudante de operador.";
	public static final String INFORME_A_SITUACAO = "Informe a situação: Ativo ou Inativo.";
	public static final String INFORME_A_VERSAO = "Informe a versão do registro, recebida na última consulta.";
	public static final String INFORME_O_NOME_COMPLETO = "Informe o nome completo.";
	public static final String NOME_COMPLETO_LONGO = "Use até 150 caracteres no nome completo.";
	public static final String APELIDO_LONGO = "Use até 50 caracteres no apelido.";
	public static final String SEM_CARACTERES_INVISIVEIS = "Remova as tabulações, quebras de linha ou outros caracteres invisíveis.";
	public static final String INFORME_O_NASCIMENTO = "Informe a data de nascimento.";
	public static final String NASCIMENTO_INVALIDO = "Informe uma data de nascimento válida, a partir de 01/01/1900.";
	public static final String NASCIMENTO_FUTURO = "A data de nascimento não pode ser no futuro.";
	public static final String EMAIL_INVALIDO = "Informe um e-mail válido, como nome@empresa.com.br.";
	public static final String TELEFONE_INVALIDO = "Informe o telefone com DDD, de 10 a 13 números. Por exemplo: (11) 91234-5678.";

	/** Data de "hoje" para recusar nascimento no futuro: a fábrica fica em São Paulo. */
	static final ZoneId FUSO_DA_FABRICA = ZoneId.of("America/Sao_Paulo");
	private static final LocalDate NASCIMENTO_MINIMO = LocalDate.of(1900, 1, 1);
	private static final Pattern INVISIVEL = Pattern.compile("[\\p{Cntrl}\\p{Cs}\\p{Cf}\\p{Zl}\\p{Zp}]");
	private static final Pattern TELEFONE = Pattern.compile("^[0-9]{10,13}$");
	/** Separadores aceitos na digitação do telefone; o banco guarda só os dígitos. */
	private static final Pattern SEPARADORES_DO_TELEFONE = Pattern.compile("[\\s().+-]");

	/** Dados pessoais como chegaram na requisição (texto, ainda não validados). O toString não mostra os valores. */
	public record DadosInformados(String nomeCompleto, String apelido, String dataNascimento, String email, String telefone) {

		@Override
		public String toString() {
			return "DadosInformados[***]";
		}
	}

	/** Conta com os dados pessoais (versão 0 e campos nulos se ainda não foram informados). */
	public record Detalhe(Conta conta, DadosPessoais dados) {
	}

	/** Mesmo padrão do CHECK ck_usuarios_nome_usuario_caracteres (V3), aplicado depois da normalização. */
	private static final Pattern NOME_VALIDO = Pattern.compile("^[a-z0-9._-]{1,100}$");
	private static final Logger log = LoggerFactory.getLogger(ServicoDeUsuarios.class);

	private final ContasJdbc contas;
	private final PasswordEncoder codificador;

	public ServicoDeUsuarios(ContasJdbc contas, PasswordEncoder codificador) {
		this.contas = contas;
		this.codificador = codificador;
	}

	public static String perfilProibido(Role role) {
		return "Seu perfil não permite atribuir o perfil " + role.nome() + ".";
	}

	@Transactional(readOnly = true)
	public List<Conta> listar(ContaDaSessao sessao) {
		Set<Role> gestor = gestor(sessao);
		return contas.listar().stream().filter(c -> c.id() != sessao.id() && Hierarquia.gerencia(gestor, c.roles())).toList();
	}

	@Transactional(readOnly = true)
	public Set<Role> perfisAtribuiveis(ContaDaSessao sessao) {
		return Hierarquia.atribuiveis(gestor(sessao));
	}

	@Transactional(readOnly = true)
	public Detalhe obter(ContaDaSessao sessao, long id) {
		return detalhe(alvo(sessao, gestor(sessao), id, "consultar").id());
	}

	@Transactional(readOnly = true)
	public List<Evento> eventos(ContaDaSessao sessao, long id) {
		alvo(sessao, gestor(sessao), id, "consultar o histórico de");
		return contas.eventos(id);
	}

	@Transactional
	public Detalhe criar(ContaDaSessao sessao, String usuario, String perfil, String senhaTemporaria, DadosInformados informados) {
		contas.travarEscritas();
		Set<Role> gestor = gestor(sessao);
		List<ErroDeCampo> erros = new ArrayList<>();
		DadosPessoais dados = dadosPessoais(informados, true, erros);
		String nome = nomeDeUsuario(usuario, erros);
		Role role = perfil(perfil, erros);
		PoliticaDeSenha.problema(senhaTemporaria, nome).ifPresent(m -> erros.add(new ErroDeCampo("senhaTemporaria", m)));
		recusarSeHouver(erros);
		permitir(sessao, gestor, role);
		long id;
		try {
			id = contas.inserir(nome, codificador.encode(senhaTemporaria), role);
		}
		catch (DuplicateKeyException e) {
			throw FalhaDeNegocio.conflito("usuario", USUARIO_EM_USO);
		}
		gravou(contas.gravarDadosPessoais(id, dados, 0));
		contas.registrarEvento(sessao.id(), id, Acao.CADASTRO, null, role.name());
		return detalhe(id);
	}

	/**
	 * Dados pessoais da conta, com versão própria: não muda {@code usuarios.versao} e não encerra sessões. Nome completo
	 * e data de nascimento são obrigatórios no cadastro novo e, depois de informados, não podem ser apagados; numa conta
	 * anterior, sem eles, os demais campos podem ser preenchidos sozinhos (nada é inventado).
	 */
	@Transactional
	public Detalhe alterarDadosPessoais(ContaDaSessao sessao, long id, DadosInformados informados, Integer versao) {
		contas.travarEscritas();
		Conta alvo = alvo(sessao, gestor(sessao), id, "alterar os dados pessoais de");
		DadosPessoais atuais = contas.dadosPessoais(id);
		List<ErroDeCampo> erros = new ArrayList<>();
		DadosPessoais novos = dadosPessoais(informados, false, erros);
		if (atuais.nomeCompleto() != null && novos.nomeCompleto() == null && !temErro(erros, "nomeCompleto")) {
			erros.add(new ErroDeCampo("nomeCompleto", INFORME_O_NOME_COMPLETO));
		}
		if (atuais.dataNascimento() != null && novos.dataNascimento() == null && !temErro(erros, "dataNascimento")) {
			erros.add(new ErroDeCampo("dataNascimento", INFORME_O_NASCIMENTO));
		}
		exigirVersao(versao, erros);
		recusarSeHouver(erros);
		List<String> alterados = camposAlterados(atuais, novos);
		if (atuais.versao() != versao) {
			throw FalhaDeNegocio.conflito(null, ALTERADO_POR_OUTRA_PESSOA);
		}
		if (alterados.isEmpty()) {
			return detalhe(alvo.id());
		}
		gravou(contas.gravarDadosPessoais(id, novos, versao));
		contas.registrarEvento(sessao.id(), id, Acao.ALTERACAO_DOS_DADOS_PESSOAIS, null, String.join(",", alterados));
		return detalhe(id);
	}

	@Transactional
	public Detalhe alterarUsuario(ContaDaSessao sessao, long id, String usuario, Integer versao) {
		contas.travarEscritas();
		Conta alvo = alvo(sessao, gestor(sessao), id, "alterar");
		List<ErroDeCampo> erros = new ArrayList<>();
		String nome = nomeDeUsuario(usuario, erros);
		exigirVersao(versao, erros);
		recusarSeHouver(erros);
		if (nome.equals(alvo.usuario())) {
			return detalhe(mesmaVersao(alvo, versao).id());
		}
		try {
			gravou(contas.alterarNome(id, nome, versao));
		}
		catch (DuplicateKeyException e) {
			throw FalhaDeNegocio.conflito("usuario", USUARIO_EM_USO);
		}
		contas.registrarEvento(sessao.id(), id, Acao.ALTERACAO_DO_USUARIO, alvo.usuario(), nome);
		return detalhe(id);
	}

	@Transactional
	public Detalhe alterarPerfil(ContaDaSessao sessao, long id, String perfil, Integer versao) {
		contas.travarEscritas();
		Set<Role> gestor = gestor(sessao);
		Conta alvo = alvo(sessao, gestor, id, "trocar o perfil de");
		List<ErroDeCampo> erros = new ArrayList<>();
		Role role = perfil(perfil, erros);
		exigirVersao(versao, erros);
		recusarSeHouver(erros);
		permitir(sessao, gestor, role);
		if (alvo.roles().equals(Set.of(role))) {
			return detalhe(mesmaVersao(alvo, versao).id());
		}
		// Reforço: quem tira um Admin é outro Admin ativo, relido depois do bloqueio (gestor()); esta guarda cobre o
		// caso de a regra de quem gerencia Admin mudar.
		if (alvo.ativo() && alvo.roles().contains(Role.ADMIN) && role != Role.ADMIN && !contas.existeOutroAdminAtivo(id)) {
			throw FalhaDeNegocio.conflito("perfil", ULTIMO_ADMIN);
		}
		gravou(contas.alterarRole(id, role, versao));
		contas.registrarEvento(sessao.id(), id, Acao.TROCA_DE_PERFIL, ContasJdbc.texto(alvo.roles()), role.name());
		return detalhe(id);
	}

	@Transactional
	public Detalhe alterarSituacao(ContaDaSessao sessao, long id, String situacao, Integer versao) {
		contas.travarEscritas();
		Conta alvo = alvo(sessao, gestor(sessao), id, "alterar a situação de");
		List<ErroDeCampo> erros = new ArrayList<>();
		Boolean ativo = "Ativo".equals(situacao) ? Boolean.TRUE : "Inativo".equals(situacao) ? Boolean.FALSE : null;
		if (ativo == null) {
			erros.add(new ErroDeCampo("situacao", INFORME_A_SITUACAO));
		}
		exigirVersao(versao, erros);
		recusarSeHouver(erros);
		if (ativo == alvo.ativo()) {
			return detalhe(mesmaVersao(alvo, versao).id());
		}
		if (!ativo && alvo.roles().contains(Role.ADMIN) && !contas.existeOutroAdminAtivo(id)) { // reforço, ver alterarPerfil
			throw FalhaDeNegocio.conflito("situacao", ULTIMO_ADMIN);
		}
		gravou(contas.alterarSituacao(id, ativo, versao));
		contas.registrarEvento(sessao.id(), id, ativo ? Acao.REATIVACAO : Acao.INATIVACAO, null, null);
		return detalhe(id);
	}

	@Transactional
	public Detalhe definirSenhaTemporaria(ContaDaSessao sessao, long id, String senhaTemporaria, Integer versao) {
		contas.travarEscritas();
		Conta alvo = alvo(sessao, gestor(sessao), id, "definir senha temporária de");
		List<ErroDeCampo> erros = new ArrayList<>();
		PoliticaDeSenha.problema(senhaTemporaria, alvo.usuario()).ifPresent(m -> erros.add(new ErroDeCampo("senhaTemporaria", m)));
		exigirVersao(versao, erros);
		recusarSeHouver(erros);
		gravou(contas.definirSenhaTemporaria(id, codificador.encode(senhaTemporaria), versao));
		contas.registrarEvento(sessao.id(), id, Acao.SENHA_TEMPORARIA, null, null);
		return detalhe(id);
	}

	private Detalhe detalhe(long id) {
		return new Detalhe(contas.obter(id).orElseThrow(), contas.dadosPessoais(id));
	}

	/**
	 * Valida e normaliza os dados pessoais: texto sem espaços nas pontas, opcional vazio vira nulo, e-mail em
	 * minúsculas, telefone só com dígitos. {@code novaConta}: nome completo e data de nascimento obrigatórios.
	 */
	static DadosPessoais dadosPessoais(DadosInformados informados, boolean novaConta, List<ErroDeCampo> erros) {
		DadosInformados d = informados == null ? new DadosInformados(null, null, null, null, null) : informados;
		String nomeCompleto = texto(d.nomeCompleto(), "nomeCompleto", 150, NOME_COMPLETO_LONGO, erros);
		if (novaConta && nomeCompleto == null && !temErro(erros, "nomeCompleto")) {
			erros.add(new ErroDeCampo("nomeCompleto", INFORME_O_NOME_COMPLETO));
		}
		String apelido = texto(d.apelido(), "apelido", 50, APELIDO_LONGO, erros);
		LocalDate nascimento = nascimento(d.dataNascimento(), novaConta, erros);
		String email = email(d.email(), erros);
		String telefone = telefone(d.telefone(), erros);
		return new DadosPessoais(nomeCompleto, apelido, nascimento, email, telefone, 0);
	}

	private static String vazioComoNulo(String valor) {
		if (valor == null) {
			return null;
		}
		String limpo = valor.strip();
		return limpo.isEmpty() ? null : limpo;
	}

	private static String texto(String valor, String campo, int maximo, String mensagemDeTamanho, List<ErroDeCampo> erros) {
		String limpo = vazioComoNulo(valor);
		if (limpo == null) {
			return null;
		}
		if (INVISIVEL.matcher(limpo).find()) {
			erros.add(new ErroDeCampo(campo, SEM_CARACTERES_INVISIVEIS));
		}
		else if (limpo.length() > maximo) {
			erros.add(new ErroDeCampo(campo, mensagemDeTamanho));
		}
		return limpo;
	}

	private static LocalDate nascimento(String valor, boolean obrigatorio, List<ErroDeCampo> erros) {
		String limpo = vazioComoNulo(valor);
		if (limpo == null) {
			if (obrigatorio) {
				erros.add(new ErroDeCampo("dataNascimento", INFORME_O_NASCIMENTO));
			}
			return null;
		}
		LocalDate data;
		try {
			data = LocalDate.parse(limpo); // AAAA-MM-DD, o formato do campo de data do navegador
		}
		catch (DateTimeParseException e) {
			erros.add(new ErroDeCampo("dataNascimento", NASCIMENTO_INVALIDO));
			return null;
		}
		if (data.isBefore(NASCIMENTO_MINIMO)) {
			erros.add(new ErroDeCampo("dataNascimento", NASCIMENTO_INVALIDO));
		}
		else if (data.isAfter(LocalDate.now(FUSO_DA_FABRICA))) {
			erros.add(new ErroDeCampo("dataNascimento", NASCIMENTO_FUTURO));
		}
		return data;
	}

	/**
	 * Forma mínima (a mesma do CHECK da V7): um só @, ponto no domínio e ao menos 2 caracteres no fim. Só caracteres
	 * ASCII visíveis, para a conversão em minúsculas ser igual no Java e no PostgreSQL.
	 */
	private static String email(String valor, List<ErroDeCampo> erros) {
		String limpo = vazioComoNulo(valor);
		if (limpo == null) {
			return null;
		}
		String email = limpo.toLowerCase(Locale.ROOT);
		int arroba = email.indexOf('@');
		String dominio = arroba < 0 ? "" : email.substring(arroba + 1);
		int ponto = dominio.lastIndexOf('.');
		boolean valido = email.length() <= 254 && arroba > 0 && arroba == email.lastIndexOf('@') && email.chars().allMatch(c -> c > ' ' && c < 127)
				&& ponto >= 1 && dominio.length() - ponto - 1 >= 2;
		if (!valido) {
			erros.add(new ErroDeCampo("email", EMAIL_INVALIDO));
		}
		return email;
	}

	private static String telefone(String valor, List<ErroDeCampo> erros) {
		String limpo = vazioComoNulo(valor);
		if (limpo == null) {
			return null;
		}
		String digitos = SEPARADORES_DO_TELEFONE.matcher(limpo).replaceAll("");
		if (!TELEFONE.matcher(digitos).matches()) {
			erros.add(new ErroDeCampo("telefone", TELEFONE_INVALIDO));
		}
		return digitos;
	}

	/** Nomes dos campos (como no banco) que mudaram; vão para o histórico sem os valores. */
	private static List<String> camposAlterados(DadosPessoais antes, DadosPessoais depois) {
		List<String> campos = new ArrayList<>();
		if (!Objects.equals(antes.nomeCompleto(), depois.nomeCompleto())) campos.add("nome_completo");
		if (!Objects.equals(antes.apelido(), depois.apelido())) campos.add("apelido");
		if (!Objects.equals(antes.dataNascimento(), depois.dataNascimento())) campos.add("data_nascimento");
		if (!Objects.equals(antes.email(), depois.email())) campos.add("email");
		if (!Objects.equals(antes.telefone(), depois.telefone())) campos.add("telefone");
		return campos;
	}

	private static boolean temErro(List<ErroDeCampo> erros, String campo) {
		return erros.stream().anyMatch(e -> campo.equals(e.campo()));
	}

	/** Roles atuais do gestor; recusa se a conta dele foi inativada ou alterada depois do login. */
	private Set<Role> gestor(ContaDaSessao sessao) {
		return contas.obter(sessao.id()).filter(c -> c.ativo() && c.versao() == sessao.versao()).map(Conta::roles)
			.orElseThrow(() -> FalhaDeNegocio.proibido(SESSAO_DESATUALIZADA));
	}

	private Conta alvo(ContaDaSessao sessao, Set<Role> gestor, long id, String acao) {
		if (id == sessao.id()) {
			throw FalhaDeNegocio.proibido(PROPRIA_CONTA);
		}
		Optional<Conta> conta = contas.obter(id);
		if (conta.isPresent() && !Hierarquia.gerencia(gestor, conta.get().roles())) {
			// Só ids no registro: tentativa de alcançar conta fora da hierarquia.
			log.warn("Usuário {} tentou {} a conta {}, fora da sua hierarquia", sessao.id(), acao, id);
		}
		return conta.filter(c -> Hierarquia.gerencia(gestor, c.roles()))
			.orElseThrow(() -> FalhaDeNegocio.naoEncontrado(USUARIO_NAO_ENCONTRADO));
	}

	private void permitir(ContaDaSessao sessao, Set<Role> gestor, Role role) {
		if (!Hierarquia.atribuiveis(gestor).contains(role)) {
			log.warn("Usuário {} tentou atribuir o perfil {}, fora da sua hierarquia", sessao.id(), role);
			throw FalhaDeNegocio.proibido(perfilProibido(role));
		}
	}

	private static Conta mesmaVersao(Conta alvo, int versao) {
		if (alvo.versao() != versao) {
			throw FalhaDeNegocio.conflito(null, ALTERADO_POR_OUTRA_PESSOA);
		}
		return alvo;
	}

	private static void gravou(boolean gravou) {
		if (!gravou) {
			throw FalhaDeNegocio.conflito(null, ALTERADO_POR_OUTRA_PESSOA);
		}
	}

	private static String nomeDeUsuario(String usuario, List<ErroDeCampo> erros) {
		String nome = UsuariosJdbc.normalizar(usuario);
		if (nome.isEmpty()) {
			erros.add(new ErroDeCampo("usuario", INFORME_O_USUARIO));
		}
		else if (!NOME_VALIDO.matcher(nome).matches()) {
			erros.add(new ErroDeCampo("usuario", USUARIO_INVALIDO));
		}
		return nome;
	}

	private static Role perfil(String perfil, List<ErroDeCampo> erros) {
		Optional<Role> role = Arrays.stream(Role.values()).filter(r -> r.nome().equals(perfil)).findFirst();
		if (role.isEmpty()) {
			erros.add(new ErroDeCampo("perfil", INFORME_O_PERFIL));
		}
		return role.orElse(null);
	}

	private static void exigirVersao(Integer versao, List<ErroDeCampo> erros) {
		if (versao == null) {
			erros.add(new ErroDeCampo("versao", INFORME_A_VERSAO));
		}
	}

	private static void recusarSeHouver(List<ErroDeCampo> erros) {
		if (!erros.isEmpty()) {
			throw FalhaDeNegocio.invalido(erros);
		}
	}
}
