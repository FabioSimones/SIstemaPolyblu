package polyline.identidade;

import java.util.Set;
import java.util.UUID;

import org.springframework.security.crypto.password.PasswordEncoder;
import polyline.identidade.infra.UsuariosJdbc;

/** Cria usuários com nome único por teste (o banco do Testcontainers é compartilhado entre as classes). */
public final class UsuariosDeTeste {

	public static final String SENHA = "Senha-de-teste-123";

	private UsuariosDeTeste() {
	}

	public static String criar(UsuariosJdbc usuarios, PasswordEncoder codificador, Role role) {
		String nome = "t-" + role.name().toLowerCase() + "-" + UUID.randomUUID().toString().substring(0, 8);
		usuarios.criar(nome, codificador.encode(SENHA), Set.of(role));
		return nome;
	}
}
