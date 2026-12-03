package polyline.identidade;

import java.util.Arrays;
import java.util.Optional;

/**
 * Roles confirmadas (L-173). Gerente tem as mesmas permissões de Supervisor (rodada 28). Ajudante de operador
 * (2026-12-02): as mesmas consultas da Laminação disponíveis ao Operador, nada de escrita nem administração. Não há
 * herança entre roles: cada política lista as que aceita.
 */
public enum Role {

	ADMIN("Admin"),
	GERENTE("Gerente"),
	SUPERVISOR("Supervisor"),
	OPERADOR("Operador"),
	AJUDANTE("Ajudante de operador");

	private final String nome;

	Role(String nome) {
		this.nome = nome;
	}

	/** Nome exibido e devolvido pela API (por exemplo, "Supervisor"). */
	public String nome() {
		return nome;
	}

	/** Autoridade usada pelo Spring Security (por exemplo, "ROLE_SUPERVISOR"). */
	public String autoridade() {
		return "ROLE_" + name();
	}

	public static Optional<Role> daAutoridade(String autoridade) {
		return Arrays.stream(values()).filter(r -> r.autoridade().equals(autoridade)).findFirst();
	}
}
