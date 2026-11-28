package polyline.plataforma.web;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * Respostas de erro no formato Problem Details (RFC 9457).
 *
 * <p>As exceções conhecidas do Spring MVC (rota inexistente, método não suportado, corpo inválido)
 * são tratadas pela classe-base. Qualquer outra exceção vira 500 com texto fixo: a mensagem
 * original, que pode conter detalhes internos, só vai para o log.
 */
@RestControllerAdvice
class TratadorGlobalDeErros extends ResponseEntityExceptionHandler {

	static final String DETALHE_ERRO_INESPERADO =
			"Ocorreu um erro inesperado. Tente de novo; se o problema continuar, avise o suporte.";

	private static final Logger log = LoggerFactory.getLogger(TratadorGlobalDeErros.class);

	/**
	 * Negações do Spring Security lançadas dentro de controllers (por exemplo, por @PreAuthorize) voltam ao
	 * filtro de segurança, que responde 401/403. Sem isto, o handler genérico abaixo as transformaria em 500.
	 */
	@ExceptionHandler({ AccessDeniedException.class, AuthenticationException.class })
	void repassarAoSpringSecurity(RuntimeException excecao) {
		throw excecao;
	}

	@ExceptionHandler(Exception.class)
	ProblemDetail erroInesperado(Exception excecao) {
		log.error("Erro inesperado ao atender a requisição", excecao);
		ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR, DETALHE_ERRO_INESPERADO);
		problema.setTitle("Erro interno");
		return problema;
	}
}
