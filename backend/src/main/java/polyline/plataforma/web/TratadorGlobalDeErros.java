package polyline.plataforma.web;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.TypeMismatchException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import polyline.plataforma.imagens.ProcessadorDeImagens;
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

	static final String DETALHE_CORPO_ILEGIVEL =
			"Não foi possível ler os dados enviados. Confira se o corpo é um JSON válido e se cada valor tem o tipo esperado.";

	static final String DETALHE_ARQUIVO_GRANDE = "A imagem tem mais de 5 MB. Reduza o tamanho e envie de novo.";

	private static final Logger log = LoggerFactory.getLogger(TratadorGlobalDeErros.class);

	/**
	 * Negações do Spring Security lançadas dentro de controllers (por exemplo, por @PreAuthorize) voltam ao
	 * filtro de segurança, que responde 401/403. Sem isto, o handler genérico abaixo as transformaria em 500.
	 */
	@ExceptionHandler({ AccessDeniedException.class, AuthenticationException.class })
	void repassarAoSpringSecurity(RuntimeException excecao) {
		throw excecao;
	}

	/** Recusas previstas pelos módulos: a mensagem já é o texto para o usuário; os erros de campo vão em "erros". */
	@ExceptionHandler(FalhaDeNegocio.class)
	ProblemDetail falhaDeNegocio(FalhaDeNegocio falha) {
		ProblemDetail problema = ProblemDetail.forStatusAndDetail(falha.status(), falha.getMessage());
		problema.setTitle(switch (falha.status()) {
			case BAD_REQUEST -> "Dados inválidos";
			case FORBIDDEN -> "Acesso negado";
			case NOT_FOUND -> "Não encontrado";
			default -> "Conflito";
		});
		problema.setProperty("erros", falha.erros());
		return problema;
	}

	/** Corpo ilegível (JSON malformado ou valor de tipo errado): texto fixo, sem ecoar o que foi enviado. */
	@Override
	protected ResponseEntity<Object> handleHttpMessageNotReadable(HttpMessageNotReadableException excecao, HttpHeaders cabecalhos,
			HttpStatusCode status, WebRequest requisicao) {
		ProblemDetail problema = ProblemDetail.forStatusAndDetail(status, DETALHE_CORPO_ILEGIVEL);
		problema.setTitle("Dados inválidos");
		return handleExceptionInternal(excecao, problema, cabecalhos, status, requisicao);
	}

	/** Parâmetro de rota de tipo errado (por exemplo, /api/perfis/abc): texto fixo, sem ecoar o valor enviado. */
	@Override
	protected ResponseEntity<Object> handleTypeMismatch(TypeMismatchException excecao, HttpHeaders cabecalhos, HttpStatusCode status,
			WebRequest requisicao) {
		ProblemDetail problema = ProblemDetail.forStatusAndDetail(status,
				"O endereço tem um identificador inválido. Volte à lista e abra o registro de novo.");
		problema.setTitle("Dados inválidos");
		return handleExceptionInternal(excecao, problema, cabecalhos, status, requisicao);
	}

	/** Arquivo acima do limite do multipart (5 MB): 413, com o erro no campo "arquivo", como as demais recusas. */
	@Override
	protected ResponseEntity<Object> handleMaxUploadSizeExceededException(MaxUploadSizeExceededException excecao, HttpHeaders cabecalhos,
			HttpStatusCode status, WebRequest requisicao) {
		ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.CONTENT_TOO_LARGE, DETALHE_ARQUIVO_GRANDE);
		problema.setTitle("Arquivo grande demais");
		problema.setProperty("erros", java.util.List.of(new FalhaDeNegocio.ErroDeCampo("arquivo", DETALHE_ARQUIVO_GRANDE)));
		return handleExceptionInternal(excecao, problema, cabecalhos, HttpStatus.CONTENT_TOO_LARGE, requisicao);
	}

	/** Envio sem a parte "arquivo": texto fixo no campo. */
	@Override
	protected ResponseEntity<Object> handleMissingServletRequestPart(MissingServletRequestPartException excecao, HttpHeaders cabecalhos,
			HttpStatusCode status, WebRequest requisicao) {
		ProblemDetail problema = ProblemDetail.forStatusAndDetail(status, "Escolha uma imagem para enviar.");
		problema.setTitle("Dados inválidos");
		problema.setProperty("erros", java.util.List.of(new FalhaDeNegocio.ErroDeCampo("arquivo", "Escolha uma imagem para enviar.")));
		return handleExceptionInternal(excecao, problema, cabecalhos, status, requisicao);
	}

	/** Processamento de imagens no limite de simultaneidade: 503, para tentar de novo em instantes. */
	@ExceptionHandler(ProcessadorDeImagens.ServidorOcupado.class)
	ResponseEntity<ProblemDetail> processamentoOcupado() {
		ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE,
				"O servidor está processando outras imagens. Tente de novo em instantes.");
		problema.setTitle("Serviço indisponível");
		return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).contentType(org.springframework.http.MediaType.APPLICATION_PROBLEM_JSON).body(problema);
	}

	@ExceptionHandler(Exception.class)
	ProblemDetail erroInesperado(Exception excecao) {
		log.error("Erro inesperado ao atender a requisição", excecao);
		ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR, DETALHE_ERRO_INESPERADO);
		problema.setTitle("Erro interno");
		return problema;
	}
}
