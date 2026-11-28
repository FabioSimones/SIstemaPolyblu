package polyline.identidade;

import java.util.Arrays;
import java.util.Optional;

/** Roles confirmadas (L-173). Gerente tem as mesmas permissões de Supervisor (rodada 28). */
public enum Role {

	ADMIN("Admin"),
	GERENTE("Gerente"),
	SUPERVISOR("Supervisor"),
	OPERADOR("Operador");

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
