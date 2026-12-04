package polyline.identidade.api;

import java.io.IOException;
import java.time.Duration;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import polyline.identidade.ImagemDePerfil;
import polyline.identidade.aplicacao.ServicoDeImagemDaConta;
import polyline.identidade.infra.ContaDaSessao;
import polyline.plataforma.web.FalhaDeNegocio;

@RestController
@Tag(name = "Conta", description = """
		Imagem da própria conta: avatar predefinido, foto enviada ou a imagem padrão (inicial do nome). Qualquer perfil, depois
		da troca obrigatória de senha. As rotas não recebem id: só a conta da sessão é alterada. Mudar a imagem não encerra
		sessões e não altera perfil nem dados cadastrais. As alterações exigem o cabeçalho X-XSRF-TOKEN.

		**Foto:** só JPEG ou PNG (conferidos pelo conteúdo, não pelo nome), até 5 MB, de 128 a 8000 pixels por lado e até 25
		megapixels. A foto é recortada em quadrado, reduzida a 256 × 256 e regravada em JPEG sem metadados (EXIF, GPS).""")
class ContaController {

	private static final String PROBLEMA = MediaType.APPLICATION_PROBLEM_JSON_VALUE;

	private final ServicoDeImagemDaConta servico;

	ContaController(ServicoDeImagemDaConta servico) {
		this.servico = servico;
	}

	@Schema(description = "Avatar escolhido")
	record EscolhaDeAvatar(@Schema(example = "avatar-03", allowableValues = { "avatar-01", "avatar-02", "avatar-03", "avatar-04",
			"avatar-05", "avatar-06", "avatar-07", "avatar-08" }) String avatar) {
	}

	@PutMapping(path = "/api/conta/imagem/avatar", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Usa um avatar predefinido", description = "Substitui a foto, se houver (a foto anterior é apagada).")
	@ApiResponse(responseCode = "200", description = "Imagem atualizada")
	@ApiResponse(responseCode = "400", description = "Avatar inexistente", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "403", description = "Troca de senha pendente ou token CSRF ausente", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	ImagemDePerfil usarAvatar(@AuthenticationPrincipal ContaDaSessao conta, @RequestBody EscolhaDeAvatar corpo) {
		return servico.usarAvatar(conta.id(), corpo.avatar());
	}

	@PostMapping(path = "/api/conta/imagem/foto", consumes = MediaType.MULTIPART_FORM_DATA_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Envia uma foto", description = "Campo multipart `arquivo`. Substitui a imagem atual; a chave da foto muda a cada envio.")
	@ApiResponse(responseCode = "200", description = "Imagem atualizada")
	@ApiResponse(responseCode = "400", description = "Formato, dimensões ou arquivo ilegível (erro no campo arquivo)", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "413", description = "Acima de 5 MB", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "503", description = "Servidor ocupado processando outras imagens", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	ImagemDePerfil enviarFoto(@AuthenticationPrincipal ContaDaSessao conta, @RequestPart("arquivo") MultipartFile arquivo) throws IOException {
		// Nome original e tipo informado pelo navegador são ignorados (e nunca registrados).
		return servico.usarFoto(conta.id(), arquivo.getBytes());
	}

	@DeleteMapping(path = "/api/conta/imagem", produces = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Volta à imagem padrão", description = "Apaga a foto ou o avatar escolhido.")
	@ApiResponse(responseCode = "200", description = "Imagem padrão")
	ImagemDePerfil remover(@AuthenticationPrincipal ContaDaSessao conta) {
		return servico.remover(conta.id());
	}

	@GetMapping("/api/fotos/{chave}")
	@Operation(summary = "Foto de uma conta ativa", description = "Pela chave aleatória que aparece na imagem da conta. Qualquer perfil.")
	@ApiResponse(responseCode = "200", description = "JPEG", content = @Content(mediaType = MediaType.IMAGE_JPEG_VALUE))
	@ApiResponse(responseCode = "404", description = "Chave inexistente, foto substituída ou conta inativa", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	ResponseEntity<byte[]> foto(@PathVariable UUID chave) {
		byte[] jpeg = servico.foto(chave).orElseThrow(() -> FalhaDeNegocio.naoEncontrado("Imagem não encontrada."));
		return imagem(jpeg);
	}

	/**
	 * Resposta de imagem: a chave muda a cada envio; o navegador guarda só no próprio cache e por pouco tempo (computadores
	 * compartilhados na fábrica, conta inativada).
	 */
	static ResponseEntity<byte[]> imagem(byte[] jpeg) {
		return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).cacheControl(CacheControl.maxAge(Duration.ofMinutes(10)).cachePrivate())
			.header("Content-Disposition", "inline").body(jpeg);
	}
}
