package polyline.plataforma.imagens;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.Test;
import polyline.plataforma.web.FalhaDeNegocio;

class ProcessadorDeImagensTest {

	final ProcessadorDeImagens processador = new ProcessadorDeImagens();

	static BufferedImage ler(byte[] jpeg) throws IOException {
		return ImageIO.read(new ByteArrayInputStream(jpeg));
	}

	static void recusada(Runnable acao, String mensagem) {
		assertThatThrownBy(acao::run).isInstanceOfSatisfying(FalhaDeNegocio.class, f -> {
			assertThat(f.status().value()).isEqualTo(400);
			assertThat(f.erros()).singleElement().satisfies(e -> {
				assertThat(e.campo()).isEqualTo("arquivo");
				assertThat(e.mensagem()).isEqualTo(mensagem);
			});
		});
	}

	@Test
	void foto_png_vira_jpeg_quadrado_de_256() throws IOException {
		byte[] saida = processador.fotoDePerfil(ImagensDeTeste.png(800, 400));

		assertThat(ProcessadorDeImagens.formato(saida)).isEqualTo("jpeg");
		BufferedImage imagem = ler(saida);
		assertThat(imagem.getWidth()).isEqualTo(256);
		assertThat(imagem.getHeight()).isEqualTo(256);
	}

	@Test
	void foto_pequena_nao_e_ampliada_alem_do_menor_lado() throws IOException {
		BufferedImage imagem = ler(processador.fotoDePerfil(ImagensDeTeste.jpeg(200, 150)));
		assertThat(imagem.getWidth()).isEqualTo(150);
		assertThat(imagem.getHeight()).isEqualTo(150);
	}

	@Test
	void ilustracao_mantem_proporcao_e_cabe_em_1600() throws IOException {
		BufferedImage grande = ler(processador.ilustracao(ImagensDeTeste.jpeg(4000, 2000)));
		assertThat(grande.getWidth()).isEqualTo(1600);
		assertThat(grande.getHeight()).isEqualTo(800);

		BufferedImage pequena = ler(processador.ilustracao(ImagensDeTeste.png(300, 200)));
		assertThat(pequena.getWidth()).isEqualTo(300);
		assertThat(pequena.getHeight()).isEqualTo(200);
	}

	@Test
	void orientacao_exif_e_aplicada_e_os_metadados_somem() throws IOException {
		byte[] entrada = ImagensDeTeste.jpegComExif(300, 200, 6);
		assertThat(ProcessadorDeImagens.orientacaoExif(entrada)).isEqualTo(6);
		assertThat(new String(entrada, StandardCharsets.ISO_8859_1)).contains("Exif").contains("GPS-FICTICIO");

		byte[] saida = processador.ilustracao(entrada);

		BufferedImage imagem = ler(saida);
		// Girada 90° no sentido horário: 300 x 200 vira 200 x 300, e o vermelho (esquerda) passa para o alto.
		assertThat(imagem.getWidth()).isEqualTo(200);
		assertThat(imagem.getHeight()).isEqualTo(300);
		assertThat(vermelho(imagem.getRGB(100, 40))).isTrue();
		assertThat(vermelho(imagem.getRGB(100, 260))).isFalse();
		String bytes = new String(saida, StandardCharsets.ISO_8859_1);
		assertThat(bytes).doesNotContain("Exif").doesNotContain("GPS-FICTICIO");
		assertThat(ProcessadorDeImagens.orientacaoExif(saida)).isEqualTo(1);
	}

	static boolean vermelho(int rgb) {
		int r = (rgb >> 16) & 0xFF, b = rgb & 0xFF;
		return r > 180 && b < 80;
	}

	@Test
	void orientacao_invalida_ou_bloco_malformado_e_ignorada() {
		assertThat(ProcessadorDeImagens.orientacaoExif(ImagensDeTeste.jpegComExif(200, 200, 9))).isEqualTo(1);
		byte[] cortado = Arrays.copyOf(ImagensDeTeste.jpegComExif(200, 200, 6), 20);
		assertThat(ProcessadorDeImagens.orientacaoExif(cortado)).isEqualTo(1);
		assertThat(ProcessadorDeImagens.orientacaoExif(ImagensDeTeste.jpeg(200, 200))).isEqualTo(1);
	}

	@Test
	void formato_e_conferido_pelo_conteudo() {
		recusada(() -> processador.fotoDePerfil(ImagensDeTeste.codificar(ImagensDeTeste.desenho(200, 200), "gif")), ProcessadorDeImagens.FORMATO);
		recusada(() -> processador.fotoDePerfil(ImagensDeTeste.codificar(ImagensDeTeste.desenho(200, 200), "bmp")), ProcessadorDeImagens.FORMATO);
		recusada(() -> processador.fotoDePerfil("<svg xmlns=\"http://www.w3.org/2000/svg\"/>".getBytes(StandardCharsets.UTF_8)),
				ProcessadorDeImagens.FORMATO);
		recusada(() -> processador.fotoDePerfil("texto qualquer com nome de foto.png".getBytes(StandardCharsets.UTF_8)), ProcessadorDeImagens.FORMATO);
		recusada(() -> processador.fotoDePerfil(new byte[0]), ProcessadorDeImagens.SEM_ARQUIVO);
		recusada(() -> processador.fotoDePerfil(null), ProcessadorDeImagens.SEM_ARQUIVO);
	}

	@Test
	void tamanho_e_dimensoes_sao_limitados() {
		recusada(() -> processador.fotoDePerfil(new byte[ProcessadorDeImagens.MAXIMO_DE_BYTES + 1]), ProcessadorDeImagens.GRANDE_DEMAIS);
		recusada(() -> processador.fotoDePerfil(ImagensDeTeste.png(127, 300)), ProcessadorDeImagens.PEQUENA);
		recusada(() -> processador.fotoDePerfil(ImagensDeTeste.png(8001, 130)), ProcessadorDeImagens.DIMENSOES);
		recusada(() -> processador.fotoDePerfil(ImagensDeTeste.pngGiganteSoCabecalho()), ProcessadorDeImagens.DIMENSOES);
	}

	@Test
	void arquivo_corrompido_ou_cortado_e_recusado() {
		byte[] jpeg = ImagensDeTeste.jpeg(400, 400);
		recusada(() -> processador.fotoDePerfil(Arrays.copyOf(jpeg, jpeg.length / 2)), ProcessadorDeImagens.ILEGIVEL);
		byte[] png = ImagensDeTeste.png(400, 400);
		recusada(() -> processador.fotoDePerfil(Arrays.copyOf(png, 60)), ProcessadorDeImagens.ILEGIVEL);
		// Cabeçalho de JPEG seguido de lixo.
		byte[] lixo = new byte[2000];
		Arrays.fill(lixo, (byte) 0x41);
		lixo[0] = (byte) 0xFF;
		lixo[1] = (byte) 0xD8;
		lixo[2] = (byte) 0xFF;
		recusada(() -> processador.fotoDePerfil(lixo), ProcessadorDeImagens.ILEGIVEL);
	}
}
