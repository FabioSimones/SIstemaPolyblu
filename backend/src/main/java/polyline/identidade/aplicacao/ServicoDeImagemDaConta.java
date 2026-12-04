package polyline.identidade.aplicacao;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Service;
import polyline.identidade.ImagemDePerfil;
import polyline.identidade.infra.ImagensDasContasJdbc;
import polyline.plataforma.imagens.ProcessadorDeImagens;
import polyline.plataforma.web.FalhaDeNegocio;
import polyline.plataforma.web.FalhaDeNegocio.ErroDeCampo;

/**
 * Imagem da própria conta. Sempre a conta da sessão (nenhuma operação recebe outro id) e nunca muda
 * {@code usuarios.versao}: as sessões continuam. O processamento da foto acontece antes e fora de qualquer transação.
 */
@Service
public class ServicoDeImagemDaConta {

	/** Avatares predefinidos (desenhos do próprio projeto, em frontend/src/assets/avatares). */
	public static final Set<String> AVATARES = Set.of("avatar-01", "avatar-02", "avatar-03", "avatar-04", "avatar-05", "avatar-06",
			"avatar-07", "avatar-08");

	private final ImagensDasContasJdbc imagens;
	private final ProcessadorDeImagens processador;

	public ServicoDeImagemDaConta(ImagensDasContasJdbc imagens, ProcessadorDeImagens processador) {
		this.imagens = imagens;
		this.processador = processador;
	}

	public ImagemDePerfil imagem(long conta) {
		return imagens.imagem(conta);
	}

	public ImagemDePerfil usarAvatar(long conta, String avatar) {
		if (avatar == null || !AVATARES.contains(avatar)) {
			throw FalhaDeNegocio.invalido(List.of(new ErroDeCampo("avatar", "Escolha um dos avatares disponíveis.")));
		}
		imagens.usarAvatar(conta, avatar);
		return imagens.imagem(conta);
	}

	public ImagemDePerfil usarFoto(long conta, byte[] arquivo) {
		byte[] jpeg = processador.fotoDePerfil(arquivo);
		imagens.usarFoto(conta, jpeg);
		return imagens.imagem(conta);
	}

	public ImagemDePerfil remover(long conta) {
		imagens.remover(conta);
		return ImagemDePerfil.PADRAO;
	}

	public Optional<byte[]> foto(UUID chave) {
		return imagens.foto(chave);
	}
}
