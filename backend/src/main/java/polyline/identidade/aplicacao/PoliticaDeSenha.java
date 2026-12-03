package polyline.identidade.aplicacao;

import java.nio.charset.StandardCharsets;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * Regras para senha temporária e nova senha. Proposta técnica (a política de senha definitiva segue pendente em
 * DIRETRIZES-TECNICAS.md): mínimo de 12 caracteres, como as contas de desenvolvimento, e máximo de 72 bytes, o limite
 * do BCrypt.
 */
public final class PoliticaDeSenha {

	public static final int MINIMO_DE_CARACTERES = 12;
	public static final int MAXIMO_DE_BYTES = 72;
	private static final Pattern INVISIVEL = Pattern.compile("[\\p{Cntrl}\\p{Cs}]");

	private PoliticaDeSenha() {
	}

	/** Mensagem do primeiro problema encontrado, ou vazio se a senha é aceita. */
	public static Optional<String> problema(String senha, String nomeUsuario) {
		if (senha == null || senha.isEmpty()) {
			return Optional.of("Informe a senha.");
		}
		if (!senha.equals(senha.strip())) {
			return Optional.of("Remova os espaços do início e do fim da senha.");
		}
		if (INVISIVEL.matcher(senha).find()) {
			return Optional.of("Remova as tabulações, quebras de linha ou outros caracteres invisíveis da senha.");
		}
		if (senha.codePointCount(0, senha.length()) < MINIMO_DE_CARACTERES) {
			return Optional.of("A senha deve ter pelo menos " + MINIMO_DE_CARACTERES + " caracteres.");
		}
		if (senha.getBytes(StandardCharsets.UTF_8).length > MAXIMO_DE_BYTES) {
			return Optional.of("A senha é longa demais: use no máximo 72 letras sem acento (letras acentuadas contam em dobro).");
		}
		if (nomeUsuario != null && senha.equalsIgnoreCase(nomeUsuario.strip())) {
			return Optional.of("A senha não pode ser igual ao nome de usuário.");
		}
		return Optional.empty();
	}
}
