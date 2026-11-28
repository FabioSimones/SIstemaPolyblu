package polyline.saude;

import java.sql.Connection;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

import javax.sql.DataSource;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Verificação mínima de disponibilidade: a API responde e o banco aceita conexão. */
@RestController
@RequestMapping("/api/saude")
@Tag(name = "Saúde", description = "Disponibilidade da API e do banco de dados")
class SaudeController {

	static final String DETALHE_BANCO_INDISPONIVEL = "O banco de dados não respondeu. Tente de novo em instantes.";
	private static final int ESPERA_MAXIMA_SEGUNDOS = 2;
	/** Endpoint anônimo: a verificação real do banco acontece no máximo uma vez por intervalo, para não esgotar o pool. */
	static final Duration VALIDADE_DA_VERIFICACAO = Duration.ofSeconds(5);
	private static final Logger log = LoggerFactory.getLogger(SaudeController.class);

	private final DataSource dataSource;
	private final Clock relogio;
	private volatile Verificacao ultima;

	@Autowired
	SaudeController(DataSource dataSource) {
		this(dataSource, Clock.systemUTC());
	}

	SaudeController(DataSource dataSource, Clock relogio) {
		this.dataSource = dataSource;
		this.relogio = relogio;
	}

	@GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Verifica se a API e o banco de dados estão disponíveis",
			description = "Não exige autenticação e não expõe versões, endereços nem detalhes internos.")
	@ApiResponse(responseCode = "200", description = "API e banco disponíveis",
			content = @Content(schema = @Schema(implementation = Saude.class)))
	@ApiResponse(responseCode = "503", description = "Banco de dados indisponível",
			content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	ResponseEntity<?> verificar() {
		if (bancoDisponivelComCache()) {
			return ResponseEntity.ok(new Saude("ok", "ok"));
		}
		ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, DETALHE_BANCO_INDISPONIVEL);
		problema.setTitle("Serviço indisponível");
		return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).contentType(MediaType.APPLICATION_PROBLEM_JSON).body(problema);
	}

	private boolean bancoDisponivelComCache() {
		Instant agora = relogio.instant();
		Verificacao anterior = ultima;
		if (anterior != null && anterior.feitaEm().plus(VALIDADE_DA_VERIFICACAO).isAfter(agora)) {
			return anterior.bancoDisponivel();
		}
		boolean disponivel = bancoDisponivel();
		ultima = new Verificacao(agora, disponivel);
		return disponivel;
	}

	private record Verificacao(Instant feitaEm, boolean bancoDisponivel) {
	}

	private boolean bancoDisponivel() {
		try (Connection conexao = dataSource.getConnection()) {
			return conexao.isValid(ESPERA_MAXIMA_SEGUNDOS);
		}
		catch (SQLException e) {
			// Só o tipo do erro: a mensagem do driver pode conter endereço e usuário do banco.
			log.warn("Banco indisponível na verificação de saúde ({}).", e.getClass().getSimpleName());
			return false;
		}
	}

	@Schema(description = "Situação da API e do banco de dados")
	record Saude(
			@Schema(description = "Situação da API", example = "ok") String status,
			@Schema(description = "Situação do banco de dados", example = "ok") String banco) {
	}
}
