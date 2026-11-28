package polyline.identidade.infra;

import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import polyline.identidade.Role;

/** Usuários locais no PostgreSQL. É também o {@link UserDetailsService} usado na autenticação. */
@Repository
public class UsuariosJdbc implements UserDetailsService {

	/** Falhas seguidas que bloqueiam a conta temporariamente (equivalente ao padrão usado na T01). */
	public static final int FALHAS_PARA_BLOQUEIO = 5;
	/** Duração do bloqueio temporário, em minutos. */
	public static final int MINUTOS_DE_BLOQUEIO = 5;

	/** Mesmo padrão do CHECK ck_usuarios_nome_usuario_caracteres (V3). */
	private static final Pattern NOME_VALIDO = Pattern.compile("^[a-z0-9._-]{1,100}$");

	private final JdbcClient jdbc;

	public UsuariosJdbc(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/** Nome de usuário normalizado: sem espaços nas pontas e em minúsculas. */
	public static String normalizar(String nomeUsuario) {
		return nomeUsuario == null ? "" : nomeUsuario.strip().toLowerCase(Locale.ROOT);
	}

	@Override
	public UserDetails loadUserByUsername(String nomeUsuario) {
		String nome = normalizar(nomeUsuario);
		// O bloqueio temporário é controlado em registrarTentativa (antes da senha), não aqui.
		var dados = jdbc.sql("SELECT id, senha_hash, ativo FROM usuarios WHERE nome_usuario = :nome")
			.param("nome", nome)
			.query((rs, i) -> new Dados(rs.getLong("id"), rs.getString("senha_hash"), rs.getBoolean("ativo")))
			.optional()
			.orElseThrow(() -> new UsernameNotFoundException("Usuário não encontrado"));
		String[] autoridades = rolesDe(dados.id()).stream().map(Role::autoridade).toArray(String[]::new);
		return User.withUsername(nome)
			.password(dados.senhaHash())
			.disabled(!dados.ativo())
			.authorities(autoridades)
			.build();
	}

	private record Dados(long id, String senhaHash, boolean ativo) {
	}

	public boolean existe(String nomeUsuario) {
		return jdbc.sql("SELECT EXISTS (SELECT 1 FROM usuarios WHERE nome_usuario = :nome)")
			.param("nome", normalizar(nomeUsuario)).query(Boolean.class).single();
	}

	/** Cria um usuário com as roles informadas. O hash já deve vir calculado pelo PasswordEncoder. */
	@Transactional
	public long criar(String nomeUsuario, String senhaHash, Set<Role> roles) {
		if (!NOME_VALIDO.matcher(normalizar(nomeUsuario)).matches()) {
			throw new IllegalArgumentException("Nome de usuário inválido: use de 1 a 100 letras minúsculas, dígitos, ponto, sublinhado ou hífen.");
		}
		long id = jdbc.sql("INSERT INTO usuarios (nome_usuario, senha_hash) VALUES (:nome, :hash) RETURNING id")
			.param("nome", normalizar(nomeUsuario)).param("hash", senhaHash).query(Long.class).single();
		roles.forEach(role -> adicionarRole(id, role));
		return id;
	}

	/** Garante a role sem duplicar, só em conta ativa; não mexe na senha. Devolve se a conta está ativa. */
	public boolean garantirRoleSeAtiva(String nomeUsuario, Role role) {
		int linhas = jdbc.sql("""
				INSERT INTO usuario_roles (usuario_id, role)
				SELECT id, :role FROM usuarios WHERE nome_usuario = :nome AND ativo
				ON CONFLICT (usuario_id, role) DO NOTHING""")
			.param("role", role.name()).param("nome", normalizar(nomeUsuario)).update();
		return linhas > 0 || jdbc.sql("SELECT EXISTS (SELECT 1 FROM usuarios WHERE nome_usuario = :nome AND ativo)")
			.param("nome", normalizar(nomeUsuario)).query(Boolean.class).single();
	}

	public List<Role> roles(String nomeUsuario) {
		return idDe(nomeUsuario).map(this::rolesDe).orElse(List.of());
	}

	/**
	 * Conta uma tentativa de login ANTES da comparação da senha, numa única instrução atômica: requisições
	 * paralelas ficam em fila no bloqueio de linha do PostgreSQL, e no máximo {@link #FALHAS_PARA_BLOQUEIO}
	 * tentativas são avaliadas por janela. A tentativa que atinge o limite ativa o bloqueio temporário.
	 * O login bem-sucedido zera tudo ({@link #registrarSucesso}).
	 *
	 * @return {@code true} se a conta já estava bloqueada antes desta tentativa (a tentativa deve ser recusada);
	 *         {@code false} se pode ser avaliada, inclusive quando o usuário não existe (nada é alterado).
	 */
	public boolean registrarTentativaEstavaBloqueada(String nomeUsuario) {
		// RETURNING OLD (PostgreSQL 18): o estado de bloqueio ANTES desta atualização.
		return jdbc.sql("""
				UPDATE usuarios SET
				    tentativas_falhas = CASE
				        WHEN bloqueado_ate > now() THEN tentativas_falhas
				        WHEN tentativas_falhas + 1 >= :limite THEN 0
				        ELSE tentativas_falhas + 1 END,
				    bloqueado_ate = CASE
				        WHEN bloqueado_ate > now() THEN bloqueado_ate
				        WHEN tentativas_falhas + 1 >= :limite THEN now() + make_interval(mins => :minutos)
				        ELSE bloqueado_ate END
				WHERE nome_usuario = :nome
				RETURNING (old.bloqueado_ate IS NOT NULL AND old.bloqueado_ate > now()) AS bloqueada""")
			.param("limite", FALHAS_PARA_BLOQUEIO).param("minutos", MINUTOS_DE_BLOQUEIO)
			.param("nome", normalizar(nomeUsuario)).query(Boolean.class).optional().orElse(false);
	}

	/** Login bem-sucedido: zera as falhas acumuladas. */
	public void registrarSucesso(String nomeUsuario) {
		jdbc.sql("UPDATE usuarios SET tentativas_falhas = 0, bloqueado_ate = NULL WHERE nome_usuario = :nome AND (tentativas_falhas <> 0 OR bloqueado_ate IS NOT NULL)")
			.param("nome", normalizar(nomeUsuario)).update();
	}

	private Optional<Long> idDe(String nomeUsuario) {
		return jdbc.sql("SELECT id FROM usuarios WHERE nome_usuario = :nome").param("nome", normalizar(nomeUsuario))
			.query(Long.class).optional();
	}

	private List<Role> rolesDe(long id) {
		return jdbc.sql("SELECT role FROM usuario_roles WHERE usuario_id = :id ORDER BY role").param("id", id)
			.query(String.class).list().stream().map(Role::valueOf).toList();
	}

	private void adicionarRole(long id, Role role) {
		jdbc.sql("INSERT INTO usuario_roles (usuario_id, role) VALUES (:id, :role) ON CONFLICT (usuario_id, role) DO NOTHING")
			.param("id", id).param("role", role.name()).update();
	}
}
