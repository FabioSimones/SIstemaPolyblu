package polyline.identidade;

import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Imagem exibida para uma conta: a padrão (inicial do nome, desenhada pela interface), um avatar predefinido ou uma
 * foto enviada pela própria pessoa. A foto é identificada só pela chave aleatória gerada no servidor, nunca pelo id da
 * conta.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
@Schema(description = "Imagem da conta: padrão (inicial), avatar predefinido ou foto")
public record ImagemDePerfil(@Schema(allowableValues = { "padrao", "avatar", "foto" }) String tipo,
		@Schema(description = "Só no tipo avatar", example = "avatar-03") String avatar,
		@Schema(description = "Só no tipo foto", example = "/api/fotos/7d7e0f2a-3c1b-4f53-9a43-0a6c2d8f9b11") String url) {

	public static final ImagemDePerfil PADRAO = new ImagemDePerfil("padrao", null, null);

	public static ImagemDePerfil de(String avatar, UUID fotoChave) {
		if (fotoChave != null) {
			return new ImagemDePerfil("foto", null, "/api/fotos/" + fotoChave);
		}
		return avatar != null ? new ImagemDePerfil("avatar", avatar, null) : PADRAO;
	}
}
