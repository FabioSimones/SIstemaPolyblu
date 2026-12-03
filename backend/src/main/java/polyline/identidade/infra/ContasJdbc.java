package polyline.identidade.infra;

import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import polyline.identidade.Role;

/**
 * Contas na visão da administração de usuários: situação, roles, versão, dados pessoais e histórico. As escritas em
 * {@code usuarios} incrementam {@code versao} (o que encerra as sessões abertas da conta) e só gravam se a versão
 * informada for a atual. Exceção: os dados pessoais ficam em {@code usuario_dados_pessoais}, com versão própria, e
 * alterá-los não encerra sessões.
 */
@Repository
public class ContasJdbc {

	/** Chave do bloqueio que serializa as escritas administrativas (proteção do último Admin ativo). */
	static final long CHAVE_DAS_ESCRITAS = 7_310_001L;

	public enum Acao { CADASTRO, ALTERACAO_DO_USUARIO, TROCA_DE_PERFIL, INATIVACAO, REATIVACAO, SENHA_TEMPORARIA, TROCA_DE_SENHA,
		ALTERACAO_DOS_DADOS_PESSOAIS }

	/** {@code nomeCompleto} nulo: conta sem dados pessoais informados (contas anteriores à V7). */
	public record Conta(long id, String usuario, boolean ativo, boolean trocaDeSenhaObrigatoria, int versao, OffsetDateTime criadoEm,
			Set<Role> roles, String nomeCompleto) {

		/** Sem o nome completo, para não ir a logs. */
		@Override
		public String toString() {
			return "Conta[id=" + id + ", usuario=" + usuario + ", ativo=" + ativo + ", versao=" + versao + ", roles=" + roles + "]";
		}
	}

	/**
	 * Dados pessoais já normalizados (opcional ausente = nulo). {@code versao} 0: a conta ainda não tem a linha. O
	 * {@code toString} não mostra os valores, para não irem a logs.
	 */
	public record DadosPessoais(String nomeCompleto, String apelido, LocalDate dataNascimento, String email, String telefone, int versao) {

		public static final DadosPessoais NENHUM = new DadosPessoais(null, null, null, null, null, 0);

		@Override
		public String toString() {
			return "DadosPessoais[***, versao=" + versao + "]";
		}
	}

	public record Evento(long id, OffsetDateTime ocorridoEm, String autor, Acao acao, String de, String para) {
	}

	private static final String SELECAO = """
			SELECT u.id, u.nome_usuario, u.ativo, u.troca_de_senha_obrigatoria, u.versao, u.criado_em, d.nome_completo,
			       array_remove(array_agg(r.role ORDER BY r.role), NULL) AS roles
			FROM usuarios u LEFT JOIN usuario_roles r ON r.usuario_id = u.id
			                LEFT JOIN usuario_dados_pessoais d ON d.usuario_id = u.id
			""";
	private static final String AGRUPAMENTO = " GROUP BY u.id, d.usuario_id";

	private final JdbcClient jdbc;

	public ContasJdbc(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/**
	 * Primeira instrução de toda escrita administrativa: as escritas ficam em fila até o fim da transação, e o que for
	 * lido depois enxerga o que as anteriores gravaram (READ COMMITTED).
	 */
	public void travarEscritas() {
		jdbc.sql("SELECT 1 FROM pg_advisory_xact_lock(:chave)").param("chave", CHAVE_DAS_ESCRITAS).query(Integer.class).single();
	}

	// shortcut: lista sem paginação (dezenas de contas numa fábrica); paginar se passar de algumas centenas.
	public List<Conta> listar() {
		return jdbc.sql(SELECAO + AGRUPAMENTO + " ORDER BY u.nome_usuario").query(ContasJdbc::conta).list();
	}

	public Optional<Conta> obter(long id) {
		return jdbc.sql(SELECAO + " WHERE u.id = :id" + AGRUPAMENTO).param("id", id).query(ContasJdbc::conta).optional();
	}

	public Optional<String> senhaHash(long id) {
		return jdbc.sql("SELECT senha_hash FROM usuarios WHERE id = :id").param("id", id).query(String.class).optional();
	}

	/** Conta nova, ativa, com troca de senha obrigatória no primeiro acesso. */
	public long inserir(String usuario, String senhaHash, Role role) {
		long id = jdbc.sql("""
				INSERT INTO usuarios (nome_usuario, senha_hash, troca_de_senha_obrigatoria) VALUES (:nome, :hash, true) RETURNING id""")
			.param("nome", usuario).param("hash", senhaHash).query(Long.class).single();
		jdbc.sql("INSERT INTO usuario_roles (usuario_id, role) VALUES (:id, :role)").param("id", id).param("role", role.name()).update();
		return id;
	}

	public DadosPessoais dadosPessoais(long id) {
		return jdbc.sql("""
				SELECT nome_completo, apelido, data_nascimento, email, telefone, versao FROM usuario_dados_pessoais WHERE usuario_id = :id""")
			.param("id", id)
			.query((rs, i) -> new DadosPessoais(rs.getString("nome_completo"), rs.getString("apelido"),
					rs.getObject("data_nascimento", LocalDate.class), rs.getString("email"), rs.getString("telefone"), rs.getInt("versao")))
			.optional().orElse(DadosPessoais.NENHUM);
	}

	/**
	 * Grava os dados pessoais se a versão informada for a atual (0: a conta ainda não tem a linha). Não toca em
	 * {@code usuarios.versao}: as sessões da conta continuam.
	 */
	public boolean gravarDadosPessoais(long id, DadosPessoais dados, int versao) {
		if (versao == 0) {
			return jdbc.sql("""
					INSERT INTO usuario_dados_pessoais (usuario_id, nome_completo, apelido, data_nascimento, email, telefone)
					VALUES (:id, :nome, :apelido, :nascimento, :email, :telefone) ON CONFLICT (usuario_id) DO NOTHING""")
				.param("id", id).params(valores(dados)).update() == 1;
		}
		return jdbc.sql("""
				UPDATE usuario_dados_pessoais SET nome_completo = :nome, apelido = :apelido, data_nascimento = :nascimento,
				       email = :email, telefone = :telefone, versao = versao + 1, atualizado_em = now()
				WHERE usuario_id = :id AND versao = :versao""")
			.param("id", id).param("versao", versao).params(valores(dados)).update() == 1;
	}

	private static java.util.Map<String, Object> valores(DadosPessoais dados) {
		var valores = new java.util.HashMap<String, Object>();
		valores.put("nome", dados.nomeCompleto());
		valores.put("apelido", dados.apelido());
		valores.put("nascimento", dados.dataNascimento());
		valores.put("email", dados.email());
		valores.put("telefone", dados.telefone());
		return valores;
	}

	public boolean alterarNome(long id, String usuario, int versao) {
		return atualizar("nome_usuario = :valor", id, versao, usuario);
	}

	/** Troca o conjunto de roles pela role informada (a administração define uma role por conta). */
	public boolean alterarRole(long id, Role role, int versao) {
		if (!atualizar(null, id, versao, null)) {
			return false;
		}
		jdbc.sql("DELETE FROM usuario_roles WHERE usuario_id = :id AND role <> :role").param("id", id).param("role", role.name()).update();
		jdbc.sql("INSERT INTO usuario_roles (usuario_id, role) VALUES (:id, :role) ON CONFLICT (usuario_id, role) DO NOTHING")
			.param("id", id).param("role", role.name()).update();
		return true;
	}

	public boolean alterarSituacao(long id, boolean ativo, int versao) {
		return atualizar("ativo = :valor", id, versao, ativo);
	}

	/** Senha temporária: troca obrigatória no próximo acesso e fim do bloqueio por tentativas. */
	public boolean definirSenhaTemporaria(long id, String senhaHash, int versao) {
		return atualizar("senha_hash = :valor, troca_de_senha_obrigatoria = true, tentativas_falhas = 0, bloqueado_ate = NULL", id,
				versao, senhaHash);
	}

	/** Troca da própria senha, com o evento na mesma transação. */
	@Transactional
	public boolean trocarPropriaSenha(long id, String senhaHash, int versao) {
		if (!atualizar("senha_hash = :valor, troca_de_senha_obrigatoria = false, tentativas_falhas = 0, bloqueado_ate = NULL", id,
				versao, senhaHash)) {
			return false;
		}
		registrarEvento(id, id, Acao.TROCA_DE_SENHA, null, null);
		return true;
	}

	/** Existe Admin ativo além da conta informada. */
	public boolean existeOutroAdminAtivo(long id) {
		return jdbc.sql("""
				SELECT EXISTS (SELECT 1 FROM usuarios u JOIN usuario_roles r ON r.usuario_id = u.id
				               WHERE r.role = 'ADMIN' AND u.ativo AND u.id <> :id)""")
			.param("id", id).query(Boolean.class).single();
	}

	public void registrarEvento(long autor, long usuario, Acao acao, String de, String para) {
		jdbc.sql("INSERT INTO usuario_eventos (autor_id, usuario_id, acao, de, para) VALUES (:autor, :usuario, :acao, :de, :para)")
			.param("autor", autor).param("usuario", usuario).param("acao", acao.name()).param("de", de).param("para", para).update();
	}

	/** Histórico da conta, do mais recente ao mais antigo, com o nome atual do autor. */
	public List<Evento> eventos(long usuario) {
		return jdbc.sql("""
				SELECT e.id, e.ocorrido_em, a.nome_usuario AS autor, e.acao, e.de, e.para
				FROM usuario_eventos e JOIN usuarios a ON a.id = e.autor_id
				WHERE e.usuario_id = :id ORDER BY e.ocorrido_em DESC, e.id DESC""")
			.param("id", usuario)
			.query((rs, i) -> new Evento(rs.getLong("id"), rs.getObject("ocorrido_em", OffsetDateTime.class), rs.getString("autor"),
					Acao.valueOf(rs.getString("acao")), rs.getString("de"), rs.getString("para")))
			.list();
	}

	/** Roles no formato guardado no histórico (por exemplo, "ADMIN,OPERADOR"). */
	public static String texto(Set<Role> roles) {
		return roles.stream().sorted().map(Role::name).collect(Collectors.joining(","));
	}

	private boolean atualizar(String atribuicao, long id, int versao, Object valor) {
		String sql = "UPDATE usuarios SET " + (atribuicao == null ? "" : atribuicao + ", ")
				+ "versao = versao + 1 WHERE id = :id AND versao = :versao";
		var comando = jdbc.sql(sql).param("id", id).param("versao", versao);
		if (atribuicao != null) {
			comando = comando.param("valor", valor);
		}
		return comando.update() == 1;
	}

	private static Conta conta(ResultSet rs, int linha) throws SQLException {
		Array roles = rs.getArray("roles");
		Set<Role> conjunto = EnumSet.noneOf(Role.class);
		Arrays.stream((String[]) roles.getArray()).map(Role::valueOf).forEach(conjunto::add);
		return new Conta(rs.getLong("id"), rs.getString("nome_usuario"), rs.getBoolean("ativo"), rs.getBoolean("troca_de_senha_obrigatoria"),
				rs.getInt("versao"), rs.getObject("criado_em", OffsetDateTime.class), Set.copyOf(conjunto), rs.getString("nome_completo"));
	}
}
