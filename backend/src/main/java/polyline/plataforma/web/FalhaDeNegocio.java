package polyline.plataforma.web;

import java.util.List;

import org.springframework.http.HttpStatus;

/**
 * Recusa prevista pelas regras de um módulo, com mensagem em português que diz o problema e como resolver.
 * O {@code TratadorGlobalDeErros} a converte em Problem Details: 400 (dados inválidos, com a lista de campos),
 * 403 (ação que o perfil do usuário não permite), 404 (registro inexistente) ou 409 (conflito de unicidade ou de versão).
 */
public final class FalhaDeNegocio extends RuntimeException {

	/** Erro associado a um campo do corpo enviado ({@code campo} nulo quando não há um campo específico). */
	public record ErroDeCampo(String campo, String mensagem) {
	}

	private final HttpStatus status;
	private final List<ErroDeCampo> erros;

	private FalhaDeNegocio(HttpStatus status, List<ErroDeCampo> erros) {
		super(erros.getFirst().mensagem(), null, false, false);
		this.status = status;
		this.erros = List.copyOf(erros);
	}

	public static FalhaDeNegocio invalido(List<ErroDeCampo> erros) {
		return new FalhaDeNegocio(HttpStatus.BAD_REQUEST, erros);
	}

	public static FalhaDeNegocio proibido(String mensagem) {
		return new FalhaDeNegocio(HttpStatus.FORBIDDEN, List.of(new ErroDeCampo(null, mensagem)));
	}

	public static FalhaDeNegocio naoEncontrado(String mensagem) {
		return new FalhaDeNegocio(HttpStatus.NOT_FOUND, List.of(new ErroDeCampo(null, mensagem)));
	}

	public static FalhaDeNegocio conflito(String campo, String mensagem) {
		return new FalhaDeNegocio(HttpStatus.CONFLICT, List.of(new ErroDeCampo(campo, mensagem)));
	}

	public HttpStatus status() {
		return status;
	}

	public List<ErroDeCampo> erros() {
		return erros;
	}
}
