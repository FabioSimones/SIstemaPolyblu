package polyline.mural.api;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import polyline.identidade.ContaAutenticada;
import polyline.identidade.Politicas;
import polyline.mural.aplicacao.ServicoDeAniversariantes;
import polyline.mural.aplicacao.ServicoDeAniversariantes.Mural;
import polyline.mural.aplicacao.ServicoDeInformativos;
import polyline.plataforma.web.FalhaDeNegocio;

@RestController
@Tag(name = "Mural", description = """
		Página inicial de todos os perfis, depois da troca obrigatória de senha (com ela pendente: **403**).

		- **Aniversariantes:** mês corrente no fuso da empresa (America/Sao_Paulo), só contas ativas com nome completo e
		  nascimento informados; nome completo, dia, mês e imagem. Nunca ano, idade, nascimento completo, contatos ou id.
		  Ordem: dia e, no empate, nome. Nascido em 29/02 aparece em fevereiro; em ano não bissexto não fica "hoje".
		  Parâmetros enviados são ignorados.
		- **Modal de aniversário (proposta):** `apresentarModal` é verdadeiro quando há aniversariantes hoje e a modal ainda
		  não foi apresentada hoje a esta conta; a interface a apresenta e registra pelo POST.
		- **Informativos:** só os publicados com o período (datas inclusivas) contendo hoje, na ordem de exibição.""")
class MuralController {

	private final ServicoDeAniversariantes aniversariantes;
	private final ServicoDeInformativos informativos;

	MuralController(ServicoDeAniversariantes aniversariantes, ServicoDeInformativos informativos) {
		this.aniversariantes = aniversariantes;
		this.informativos = informativos;
	}

	@Schema(description = "Informativo vigente (texto simples; quebras de linha preservadas)")
	record InformativoVigente(long id, String titulo, String texto,
			@Schema(description = "URL da imagem, ou nulo", example = "/api/informativos/imagens/2b0f1c7e-8e2d-4a59-9b0f-6d1c2e3a4b5c") String imagem,
			@Schema(description = "Texto alternativo da imagem; nulo = decorativa") String descricaoDaImagem) {
	}

	@GetMapping(path = "/api/mural/aniversariantes", produces = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Aniversariantes do mês corrente")
	@ApiResponse(responseCode = "200", description = "Mês, dia de hoje, se a modal deve ser apresentada e a lista ordenada")
	@ApiResponse(responseCode = "403", description = "Troca de senha pendente", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	Mural aniversariantes(@AuthenticationPrincipal ContaAutenticada conta) {
		return aniversariantes.doMes(conta.id());
	}

	@PostMapping("/api/mural/aniversariantes/apresentacao")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@Operation(summary = "Registra que a modal de aniversário de hoje foi apresentada", description = "Idempotente. Exige o cabeçalho X-XSRF-TOKEN.")
	@ApiResponse(responseCode = "204", description = "Registrada")
	void registrarApresentacao(@AuthenticationPrincipal ContaAutenticada conta) {
		aniversariantes.registrarApresentacao(conta.id());
	}

	@GetMapping(path = "/api/mural/informativos", produces = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Informativos vigentes")
	@ApiResponse(responseCode = "200", description = "Lista na ordem de exibição")
	List<InformativoVigente> informativos() {
		return informativos.vigentes().stream()
			.map(i -> new InformativoVigente(i.id(), i.titulo(), i.texto(), InformativosController.url(i.imagemChave()), i.descricaoDaImagem()))
			.toList();
	}

	@GetMapping("/api/informativos/imagens/{chave}")
	@Operation(summary = "Imagem de um informativo", description = "Vigente: qualquer perfil. Rascunho, agendado ou encerrado: só Admin e Gerente (os demais recebem 404).")
	@ApiResponse(responseCode = "200", description = "JPEG", content = @Content(mediaType = MediaType.IMAGE_JPEG_VALUE))
	@ApiResponse(responseCode = "404", description = "Inexistente ou não visível para esta sessão", content = @Content(mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE, schema = @Schema(implementation = ProblemDetail.class)))
	ResponseEntity<byte[]> imagem(@PathVariable UUID chave, Authentication autenticacao) {
		boolean gestor = Politicas.gerenciarInformativos().authorize(() -> autenticacao, null).isGranted();
		byte[] jpeg = informativos.imagem(chave, gestor).orElseThrow(() -> FalhaDeNegocio.naoEncontrado("Imagem não encontrada."));
		return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).cacheControl(CacheControl.maxAge(Duration.ofMinutes(10)).cachePrivate())
			.header("Content-Disposition", "inline").body(jpeg);
	}
}
