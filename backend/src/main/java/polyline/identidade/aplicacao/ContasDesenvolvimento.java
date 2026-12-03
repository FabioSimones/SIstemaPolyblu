package polyline.identidade.aplicacao;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.env.Environment;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import polyline.identidade.Role;
import polyline.identidade.infra.UsuariosJdbc;

/**
 * Contas fictícias de desenvolvimento: admin, gerente, supervisor, operador e ajudante, uma por role, sem dados
 * pessoais (como as contas anteriores à V7).
 *
 * <p>Só são criadas quando as duas condições valem ao mesmo tempo:
 * <ol>
 *   <li>o perfil {@code dev} está ativo;</li>
 *   <li>{@code polyline.contas-dev.habilitadas=true} foi configurado explicitamente.</li>
 * </ol>
 * Além disso, o banco precisa estar na própria máquina (loopback); caso contrário, a preparação é recusada.
 * A senha vem de {@code polyline.contas-dev.senha} (configuração externa); não existe senha padrão.
 * A preparação é idempotente: conta existente nunca tem a senha redefinida; só recebe de volta a role que faltar.
 */
@Component
public class ContasDesenvolvimento implements ApplicationRunner {

	public static final String HABILITADAS = "polyline.contas-dev.habilitadas";
	public static final String SENHA = "polyline.contas-dev.senha";
	public static final int TAMANHO_MINIMO_DA_SENHA = 12;

	public record Conta(String usuario, Role role) {
	}

	public static final List<Conta> CONTAS = List.of(
			new Conta("admin", Role.ADMIN),
			new Conta("gerente", Role.GERENTE),
			new Conta("supervisor", Role.SUPERVISOR),
			new Conta("operador", Role.OPERADOR),
			new Conta("ajudante", Role.AJUDANTE));

	private static final Logger log = LoggerFactory.getLogger(ContasDesenvolvimento.class);

	private final Environment ambiente;
	private final UsuariosJdbc usuarios;
	private final PasswordEncoder codificador;
	private final java.util.function.BooleanSupplier bancoLocal;

	@org.springframework.beans.factory.annotation.Autowired
	public ContasDesenvolvimento(Environment ambiente, UsuariosJdbc usuarios, PasswordEncoder codificador, javax.sql.DataSource dataSource) {
		this(ambiente, usuarios, codificador, () -> bancoEmLoopback(dataSource));
	}

	/** Para testes: a verificação de banco local é informada diretamente. */
	public ContasDesenvolvimento(Environment ambiente, UsuariosJdbc usuarios, PasswordEncoder codificador, java.util.function.BooleanSupplier bancoLocal) {
		this.ambiente = ambiente;
		this.usuarios = usuarios;
		this.codificador = codificador;
		this.bancoLocal = bancoLocal;
	}

	/** Todos os hosts da URL JDBC (ela pode listar vários) são 127.0.0.1, localhost ou ::1. */
	static boolean bancoEmLoopback(javax.sql.DataSource dataSource) {
		try (var conexao = dataSource.getConnection()) {
			return urlEmLoopback(conexao.getMetaData().getURL());
		}
		catch (java.sql.SQLException | RuntimeException e) {
			return false;
		}
	}

	public static boolean urlEmLoopback(String url) {
		int inicio = url.indexOf("//");
		if (inicio < 0) {
			return false;
		}
		String hosts = url.substring(inicio + 2).split("[/?]", 2)[0];
		for (String hostPorta : hosts.split(",")) {
			String host = hostPorta.startsWith("[") ? hostPorta.substring(1, hostPorta.indexOf(']')) : hostPorta.split(":", 2)[0];
			if (!(host.equals("127.0.0.1") || host.equals("localhost") || host.equals("::1"))) {
				return false;
			}
		}
		return true;
	}

	@Override
	public void run(ApplicationArguments argumentos) {
		preparar(ambiente);
	}

	/** Aplica as regras acima ao ambiente informado (separado de {@link #run} para ser testável). */
	public void preparar(Environment ambiente) {
		if (!ambiente.matchesProfiles("dev")) {
			return;
		}
		if (!ambiente.getProperty(HABILITADAS, Boolean.class, false)) {
			log.info("Contas de desenvolvimento não habilitadas ({}=false).", HABILITADAS);
			return;
		}
		if (!bancoLocal.getAsBoolean()) {
			throw new IllegalStateException("Contas de desenvolvimento só são criadas com o banco na própria máquina (127.0.0.1/localhost).");
		}
		String senha = ambiente.getProperty(SENHA);
		if (senha == null || senha.isBlank() || !senha.equals(senha.strip()) || senha.length() < TAMANHO_MINIMO_DA_SENHA
				|| senha.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72) {
			throw new IllegalStateException("Contas de desenvolvimento habilitadas, mas " + SENHA
					+ " não foi definida, tem menos de " + TAMANHO_MINIMO_DA_SENHA + " caracteres, espaços nas pontas ou passa de 72 bytes. Não há senha padrão.");
		}
		for (Conta conta : CONTAS) {
			if (usuarios.existe(conta.usuario())) {
				if (usuarios.garantirRoleSeAtiva(conta.usuario(), conta.role())) {
					log.info("Conta de desenvolvimento '{}' já existe; senha mantida.", conta.usuario());
				}
				else {
					log.warn("Conta '{}' já existe e está inativa; nada foi alterado.", conta.usuario());
				}
				continue;
			}
			try {
				usuarios.criar(conta.usuario(), codificador.encode(senha), java.util.Set.of(conta.role()));
				log.info("Conta de desenvolvimento '{}' criada.", conta.usuario());
			}
			catch (DuplicateKeyException e) {
				// Criada por outra execução no mesmo instante: trata como existente.
				usuarios.garantirRoleSeAtiva(conta.usuario(), conta.role());
			}
		}
	}
}
