package polyline.perfis;

import com.fasterxml.jackson.annotation.JsonValue;

/** Status do cadastro de perfil (RN-50). Não é estado de OP (L-185 d). Perfil novo nasce Ativo. */
public enum StatusDoPerfil {

	ATIVO("Ativo"),
	INATIVO("Inativo");

	private final String nome;

	StatusDoPerfil(String nome) {
		this.nome = nome;
	}

	/** Nome exibido e trocado pela API ("Ativo", "Inativo"). */
	@JsonValue
	public String nome() {
		return nome;
	}
}
