package polyline.plataforma.imagens;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;

import javax.imageio.ImageIO;

/** Imagens geradas na hora para os testes (nenhum arquivo de terceiros). */
public final class ImagensDeTeste {

	private ImagensDeTeste() {
	}

	/** Metade esquerda vermelha, metade direita azul: permite conferir orientação e recorte. */
	public static BufferedImage desenho(int largura, int altura) {
		BufferedImage imagem = new BufferedImage(largura, altura, BufferedImage.TYPE_INT_RGB);
		Graphics2D g = imagem.createGraphics();
		g.setColor(Color.RED);
		g.fillRect(0, 0, largura / 2, altura);
		g.setColor(Color.BLUE);
		g.fillRect(largura / 2, 0, largura - largura / 2, altura);
		g.dispose();
		return imagem;
	}

	public static byte[] codificar(BufferedImage imagem, String formato) {
		try {
			ByteArrayOutputStream saida = new ByteArrayOutputStream();
			if (!ImageIO.write(imagem, formato, saida)) {
				throw new IllegalStateException("Sem escritor para " + formato);
			}
			return saida.toByteArray();
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	public static byte[] png(int largura, int altura) {
		return codificar(desenho(largura, altura), "png");
	}

	public static byte[] jpeg(int largura, int altura) {
		return codificar(desenho(largura, altura), "jpeg");
	}

	/**
	 * JPEG com um bloco EXIF (APP1) logo depois do SOI, com a orientação informada e um texto "GPS-FICTICIO" que não pode
	 * sobreviver ao processamento.
	 */
	public static byte[] jpegComExif(int largura, int altura, int orientacao) {
		byte[] original = jpeg(largura, altura);
		byte[] marca = "GPS-FICTICIO".getBytes(StandardCharsets.US_ASCII);
		// TIFF big-endian: cabeçalho (8) + IFD com 1 entrada (2 + 12 + 4) + texto.
		ByteArrayOutputStream tiff = new ByteArrayOutputStream();
		tiff.writeBytes(new byte[] { 'M', 'M', 0, 42, 0, 0, 0, 8 });
		tiff.writeBytes(new byte[] { 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, (byte) orientacao, 0, 0, 0, 0, 0, 0 });
		tiff.writeBytes(marca);
		byte[] corpo = tiff.toByteArray();
		int tamanho = 2 + 6 + corpo.length;
		ByteArrayOutputStream saida = new ByteArrayOutputStream();
		saida.write(0xFF);
		saida.write(0xD8);
		saida.writeBytes(new byte[] { (byte) 0xFF, (byte) 0xE1, (byte) (tamanho >> 8), (byte) tamanho, 'E', 'x', 'i', 'f', 0, 0 });
		saida.writeBytes(corpo);
		saida.write(original, 2, original.length - 2);
		return saida.toByteArray();
	}

	/** PNG que declara 6000 x 6000 no cabeçalho (36 megapixels) e não tem dados: precisa ser recusado sem decodificar. */
	public static byte[] pngGiganteSoCabecalho() {
		byte[] verdadeiro = png(200, 200);
		// IHDR começa no byte 16 (largura) e 20 (altura); o CRC fica errado, mas a recusa vem antes de qualquer leitura de dados.
		byte[] falso = verdadeiro.clone();
		escrever32(falso, 16, 6000);
		escrever32(falso, 20, 6000);
		return falso;
	}

	private static void escrever32(byte[] b, int i, int valor) {
		b[i] = (byte) (valor >>> 24);
		b[i + 1] = (byte) (valor >>> 16);
		b[i + 2] = (byte) (valor >>> 8);
		b[i + 3] = (byte) valor;
	}
}
