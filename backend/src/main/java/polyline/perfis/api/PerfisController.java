package polyline.perfis.api;

import java.math.BigDecimal;
import java.net.URI;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonFormat;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import polyline.perfis.LadoDoPerfil;
import polyline.perfis.Perfil;
import polyline.perfis.StatusDoPerfil;
import polyline.perfis.aplicacao.ServicoDePerfis;

@RestController
@RequestMapping(path = "/api/perfis", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Perfis", description = """
		Cadastro de perfil de PVC e seus lados, com a largura de corte da lâmina em milímetros.
		Consultam: Admin, Gerente, Supervisor e Operador. Cadastram e alteram (inclusive status e largura): Admin,
		Gerente e Supervisor. As alterações exigem sessão e o cabeçalho X-XSRF-TOKEN (ver Autenticação).

		- A largura trafega como texto decimal (`"86.5"`; vírgula decimal também é aceita). Mais de duas casas é recusado,
		  não arredondado. As respostas trazem duas casas (`"86.50"`).
		- Cada alteração envia a `versao` recebida na última consulta; versão desatualizada responde 409 sem gravar.
		- Erros em Problem Details: **400** dados inválidos (lista em `erros`), **401** sem sessão, **403** sem permissão
		  ou sem token CSRF, **404** registro inexistente, **409** código repetido ou versão desatualizada.""")
class PerfisController {

	private final ServicoDePerfis servico;

	PerfisController(ServicoDePerfis servico) {
		this.servico = servico;
	}

	@Schema(description = "Lado do perfil")
	record LadoResposta(long id, @Schema(example = "AV20") String codigo, @Schema(example = "interno") String identificacao,
			@JsonFormat(shape = JsonFormat.Shape.STRING) @Schema(type = "string", example = "86.00") BigDecimal larguraCorteMm,
			int versao) {

		static LadoResposta de(LadoDoPerfil lado) {
			return new LadoResposta(lado.id(), lado.codigo(), lado.identificacao(), lado.larguraCorteMm(), lado.versao());
		}
	}

	@Schema(description = "Perfil com seus lados")
	record PerfilResposta(long id, @Schema(example = "0105373") String codigo, @Schema(example = "Forro 200 mm") String nome,
			@Schema(allowableValues = { "Ativo", "Inativo" }) StatusDoPerfil status, int versao, List<LadoResposta> lados) {

		static PerfilResposta de(Perfil perfil) {
			return new PerfilResposta(perfil.id(), perfil.codigo(), perfil.nome(), perfil.status(), perfil.versao(),
					perfil.lados().stream().map(LadoResposta::de).toList());
		}
	}

	record NovoPerfil(@Schema(example = "0105373") String codigo, @Schema(example = "Forro 200 mm") String nome) {
	}

	record AlteracaoDoPerfil(String codigo, String nome, @Schema(description = "Versão recebida na última consulta") Integer versao) {
	}

	record AlteracaoDeStatus(@Schema(allowableValues = { "Ativo", "Inativo" }) StatusDoPerfil status, Integer versao) {
	}

	record NovoLado(@Schema(example = "AV20") String codigo, @Schema(example = "interno") String identificacao,
			@Schema(example = "86.5") String larguraCorteMm) {
	}

	record AlteracaoDoLado(String codigo, String identificacao, @Schema(example = "80") String larguraCorteMm, Integer versao) {
	}

	@GetMapping
	@Operation(summary = "Lista os perfis, inclusive os inativos, com seus lados")
	List<PerfilResposta> listar() {
		return servico.listar().stream().map(PerfilResposta::de).toList();
	}

	@GetMapping("/{id}")
	@Operation(summary = "Consulta um perfil e seus lados")
	@ApiResponse(responseCode = "200", description = "Perfil encontrado")
	@ApiResponse(responseCode = "404", description = "Perfil inexistente", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	PerfilResposta obter(@PathVariable long id) {
		return PerfilResposta.de(servico.obter(id));
	}

	@PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Cadastra um perfil", description = "O perfil nasce Ativo.")
	@ApiResponse(responseCode = "201", description = "Perfil cadastrado")
	@ApiResponse(responseCode = "409", description = "Código já usado por outro perfil", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	ResponseEntity<PerfilResposta> criar(@RequestBody NovoPerfil corpo) {
		Perfil perfil = servico.criar(corpo.codigo(), corpo.nome());
		return ResponseEntity.created(URI.create("/api/perfis/" + perfil.id())).body(PerfilResposta.de(perfil));
	}

	@PutMapping(path = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Altera código e nome do perfil")
	@ApiResponse(responseCode = "200", description = "Alteração gravada")
	@ApiResponse(responseCode = "404", description = "Registro inexistente", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "409", description = "Versão desatualizada (outra pessoa alterou) ou código repetido", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	PerfilResposta alterar(@PathVariable long id, @RequestBody AlteracaoDoPerfil corpo) {
		return PerfilResposta.de(servico.alterar(id, corpo.codigo(), corpo.nome(), corpo.versao()));
	}

	@PutMapping(path = "/{id}/status", consumes = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Ativa ou inativa o perfil", description = "Perfil inativo continua consultável.")
	@ApiResponse(responseCode = "200", description = "Alteração gravada")
	@ApiResponse(responseCode = "404", description = "Registro inexistente", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "409", description = "Versão desatualizada (outra pessoa alterou) ou código repetido", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	PerfilResposta alterarStatus(@PathVariable long id, @RequestBody AlteracaoDeStatus corpo) {
		return PerfilResposta.de(servico.alterarStatus(id, corpo.status(), corpo.versao()));
	}

	@PostMapping(path = "/{id}/lados", consumes = MediaType.APPLICATION_JSON_VALUE)
	@ResponseStatus(HttpStatus.CREATED)
	@Operation(summary = "Adiciona um lado ao perfil")
	@ApiResponse(responseCode = "201", description = "Lado cadastrado")
	@ApiResponse(responseCode = "409", description = "O perfil já tem um lado com esse código", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	LadoResposta adicionarLado(@PathVariable long id, @RequestBody NovoLado corpo) {
		return LadoResposta.de(servico.adicionarLado(id, corpo.codigo(), corpo.identificacao(), corpo.larguraCorteMm()));
	}

	@PutMapping(path = "/{id}/lados/{ladoId}", consumes = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Altera um lado do perfil", description = "Inclusive a largura de corte. Só pela rota do perfil dono do lado.")
	@ApiResponse(responseCode = "200", description = "Alteração gravada")
	@ApiResponse(responseCode = "404", description = "Registro inexistente", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "409", description = "Versão desatualizada (outra pessoa alterou) ou código repetido", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	LadoResposta alterarLado(@PathVariable long id, @PathVariable long ladoId, @RequestBody AlteracaoDoLado corpo) {
		return LadoResposta.de(servico.alterarLado(id, ladoId, corpo.codigo(), corpo.identificacao(), corpo.larguraCorteMm(), corpo.versao()));
	}
}
