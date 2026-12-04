package polyline.plataforma.imagens;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.geom.AffineTransform;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.Iterator;
import java.util.List;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReadParam;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.event.IIOReadWarningListener;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.ImageOutputStream;

import org.springframework.stereotype.Component;
import polyline.plataforma.web.FalhaDeNegocio;
import polyline.plataforma.web.FalhaDeNegocio.ErroDeCampo;

/**
 * Validação e regravação de imagens enviadas (fotos de perfil, imagens de informativos), só com o ImageIO do JDK.
 *
 * <ul>
 *   <li>Formato conferido pelos bytes iniciais (JPEG ou PNG); nome do arquivo e tipo informado pelo navegador são
 *       ignorados. O leitor usado é o do formato detectado.</li>
 *   <li>Dimensões lidas do cabeçalho e conferidas antes de decodificar; a decodificação usa subamostragem, para não
 *       montar em memória mais pixels do que o necessário.</li>
 *   <li>A orientação EXIF do JPEG é aplicada; a saída é sempre um JPEG novo, sem metadados (EXIF, GPS, ICC, textos).</li>
 *   <li>No máximo {@link #SIMULTANEAS} processamentos ao mesmo tempo; quem esperar mais de 2 s recebe 503 (não prende
 *       threads do servidor).</li>
 *   <li>Se o JPEG passar do limite do banco, é regravado com qualidade menor.</li>
 * </ul>
 */
@Component
public class ProcessadorDeImagens {

	public static final int MAXIMO_DE_BYTES = 5 * 1024 * 1024;
	static final int LADO_MINIMO = 128;
	static final int LADO_MAXIMO = 8000;
	static final long PIXELS_MAXIMOS = 25_000_000L;
	static final int LADO_DA_FOTO = 256;
	static final int LADO_DA_ILUSTRACAO = 1600;
	static final int SIMULTANEAS = 2;
	static final int LIMITE_DA_FOTO = 256 * 1024;
	static final int LIMITE_DA_ILUSTRACAO = 1024 * 1024;
	private static final float[] QUALIDADES = { 0.85f, 0.7f, 0.5f, 0.3f };

	static final String SEM_ARQUIVO = "Escolha uma imagem para enviar.";
	static final String GRANDE_DEMAIS = "A imagem tem mais de 5 MB. Reduza o tamanho e envie de novo.";
	static final String FORMATO = "Envie uma imagem JPEG ou PNG.";
	static final String PEQUENA = "A imagem é pequena demais: ela precisa ter pelo menos 128 pixels de largura e de altura.";
	static final String DIMENSOES = "A imagem é grande demais: até 8000 pixels por lado e 25 megapixels. Reduza o tamanho e envie de novo.";
	static final String ILEGIVEL = "Não foi possível ler a imagem. Ela pode estar incompleta ou usar uma variação não suportada; salve-a de novo como JPEG ou PNG e envie outra vez.";

	static {
		ImageIO.setUseCache(false); // sem arquivos temporários em disco
	}

	private final Semaphore vagas = new Semaphore(SIMULTANEAS, true);

	/** Exceção para o servidor ocupado (503), tratada no TratadorGlobalDeErros. */
	public static final class ServidorOcupado extends RuntimeException {
		ServidorOcupado() {
			super("Processamento de imagens ocupado", null, false, false);
		}
	}

	/** Foto de perfil: recorte quadrado ao centro, 256 x 256. */
	public byte[] fotoDePerfil(byte[] arquivo) {
		return processar(arquivo, true, LADO_DA_FOTO, LIMITE_DA_FOTO);
	}

	/** Imagem de informativo: sem recorte, reduzida para caber em 1600 x 1600. */
	public byte[] ilustracao(byte[] arquivo) {
		return processar(arquivo, false, LADO_DA_ILUSTRACAO, LIMITE_DA_ILUSTRACAO);
	}

	private byte[] processar(byte[] arquivo, boolean quadrado, int alvo, int limite) {
		if (arquivo == null || arquivo.length == 0) {
			throw invalido(SEM_ARQUIVO);
		}
		if (arquivo.length > MAXIMO_DE_BYTES) {
			throw invalido(GRANDE_DEMAIS);
		}
		String formato = formato(arquivo);
		if (formato == null) {
			throw invalido(FORMATO);
		}
		try {
			if (!vagas.tryAcquire(2, TimeUnit.SECONDS)) {
				throw new ServidorOcupado();
			}
		}
		catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			throw new ServidorOcupado();
		}
		try {
			BufferedImage lida = ler(arquivo, formato, quadrado, alvo);
			BufferedImage orientada = "jpeg".equals(formato) ? orientar(lida, orientacaoExif(arquivo)) : lida;
			BufferedImage pronta = redimensionar(orientada, quadrado, alvo);
			for (float qualidade : QUALIDADES) {
				byte[] jpeg = jpeg(pronta, qualidade);
				if (jpeg.length <= limite) {
					return jpeg;
				}
			}
			throw invalido(ILEGIVEL); // inalcançável na prática: 1600 x 1600 com qualidade 0,3 fica bem abaixo de 1 MB
		}
		finally {
			vagas.release();
		}
	}

	/** "jpeg", "png" ou null, pelos bytes iniciais. */
	static String formato(byte[] b) {
		if (b.length >= 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) {
			return "jpeg";
		}
		byte[] png = { (byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n' };
		if (b.length >= png.length && java.util.Arrays.equals(b, 0, png.length, png, 0, png.length)) {
			return "png";
		}
		return null;
	}

	private static BufferedImage ler(byte[] arquivo, String formato, boolean quadrado, int alvo) {
		Iterator<ImageReader> leitores = ImageIO.getImageReadersByFormatName(formato);
		if (!leitores.hasNext()) {
			throw invalido(FORMATO);
		}
		ImageReader leitor = leitores.next();
		AtomicBoolean incompleta = new AtomicBoolean();
		try (ImageInputStream entrada = ImageIO.createImageInputStream(new ByteArrayInputStream(arquivo))) {
			// ignoreMetadata: blocos de texto e perfis de cor do PNG não são lidos (nem inflados).
			leitor.setInput(entrada, true, true);
			int largura = leitor.getWidth(0);
			int altura = leitor.getHeight(0);
			if (largura < LADO_MINIMO || altura < LADO_MINIMO) {
				throw invalido(PEQUENA);
			}
			if (largura > LADO_MAXIMO || altura > LADO_MAXIMO || (long) largura * altura > PIXELS_MAXIMOS) {
				throw invalido(DIMENSOES);
			}
			ImageReadParam parametros = leitor.getDefaultReadParam();
			int referencia = quadrado ? Math.min(largura, altura) : Math.max(largura, altura);
			// Decodifica com pelo menos o tamanho final (o lado de referência continua >= alvo), nunca a imagem inteira à toa.
			int fator = Math.max(1, referencia / alvo);
			parametros.setSourceSubsampling(fator, fator, 0, 0);
			leitor.addIIOReadWarningListener(new IIOReadWarningListener() {
				@Override
				public void warningOccurred(ImageReader origem, String aviso) {
					incompleta.set(true); // por exemplo, JPEG cortado: o leitor completa com cinza em vez de falhar
				}
			});
			BufferedImage imagem = leitor.read(0, parametros);
			if (incompleta.get() || imagem == null) {
				throw invalido(ILEGIVEL);
			}
			return imagem;
		}
		catch (FalhaDeNegocio falha) {
			throw falha;
		}
		catch (IOException | RuntimeException e) {
			// CMYK, PNG malformado, cabeçalho inconsistente: texto fixo, sem detalhes do arquivo.
			throw invalido(ILEGIVEL);
		}
		finally {
			leitor.dispose();
		}
	}

	private static BufferedImage redimensionar(BufferedImage origem, boolean quadrado, int alvo) {
		int w = origem.getWidth();
		int h = origem.getHeight();
		int sx = 0, sy = 0, sw = w, sh = h, dw, dh;
		if (quadrado) {
			int lado = Math.min(w, h);
			sx = (w - lado) / 2;
			sy = (h - lado) / 2;
			sw = sh = lado;
			dw = dh = Math.min(alvo, lado);
		}
		else {
			double escala = Math.min(1.0, (double) alvo / Math.max(w, h));
			dw = Math.max(1, (int) Math.round(w * escala));
			dh = Math.max(1, (int) Math.round(h * escala));
		}
		BufferedImage destino = new BufferedImage(dw, dh, BufferedImage.TYPE_INT_RGB);
		Graphics2D g = destino.createGraphics();
		try {
			g.setColor(Color.WHITE); // transparência do PNG vira branco
			g.fillRect(0, 0, dw, dh);
			g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
			g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
			g.drawImage(origem, 0, 0, dw, dh, sx, sy, sx + sw, sy + sh, null);
		}
		finally {
			g.dispose();
		}
		return destino;
	}

	/** JPEG novo, sem nenhum metadado além do cabeçalho JFIF. */
	private static byte[] jpeg(BufferedImage imagem, float qualidade) {
		ImageWriter escritor = ImageIO.getImageWritersByFormatName("jpeg").next();
		ByteArrayOutputStream saida = new ByteArrayOutputStream();
		try (ImageOutputStream destino = ImageIO.createImageOutputStream(saida)) {
			ImageWriteParam parametros = escritor.getDefaultWriteParam();
			parametros.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
			parametros.setCompressionQuality(qualidade);
			escritor.setOutput(destino);
			escritor.write(null, new IIOImage(imagem, List.of(), null), parametros);
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
		finally {
			escritor.dispose();
		}
		return saida.toByteArray();
	}

	/** Gira ou espelha conforme a orientação EXIF (1 a 8); qualquer outro valor deixa a imagem como está. */
	static BufferedImage orientar(BufferedImage imagem, int orientacao) {
		if (orientacao < 2 || orientacao > 8) {
			return imagem;
		}
		int w = imagem.getWidth();
		int h = imagem.getHeight();
		boolean troca = orientacao >= 5;
		AffineTransform t = new AffineTransform();
		switch (orientacao) {
			case 2 -> { t.translate(w, 0); t.scale(-1, 1); }
			case 3 -> { t.translate(w, h); t.rotate(Math.PI); }
			case 4 -> { t.translate(0, h); t.scale(1, -1); }
			case 5 -> { t.rotate(-Math.PI / 2); t.scale(-1, 1); }
			case 6 -> { t.translate(h, 0); t.rotate(Math.PI / 2); }
			case 7 -> { t.translate(h, w); t.rotate(Math.PI / 2); t.scale(-1, 1); }
			default -> { t.translate(0, w); t.rotate(3 * Math.PI / 2); }
		}
		BufferedImage destino = new BufferedImage(troca ? h : w, troca ? w : h, BufferedImage.TYPE_INT_ARGB);
		Graphics2D g = destino.createGraphics();
		try {
			g.drawImage(imagem, t, null);
		}
		finally {
			g.dispose();
		}
		return destino;
	}

	/**
	 * Orientação (tag 0x0112) do bloco EXIF (APP1) de um JPEG, lida só dentro do tamanho do segmento. Qualquer
	 * inconsistência devolve 1 (sem rotação).
	 */
	static int orientacaoExif(byte[] b) {
		try {
			int i = 2;
			while (i + 4 <= b.length && (b[i] & 0xFF) == 0xFF) {
				int marcador = b[i + 1] & 0xFF;
				if (marcador == 0xDA || marcador == 0xD9) {
					return 1; // começo dos dados da imagem: não há mais segmentos de metadados
				}
				int tamanho = u16(b, i + 2, false);
				int fim = i + 2 + tamanho;
				if (tamanho < 2 || fim > b.length) {
					return 1;
				}
				if (marcador == 0xE1 && tamanho >= 16 && b[i + 4] == 'E' && b[i + 5] == 'x' && b[i + 6] == 'i' && b[i + 7] == 'f'
						&& b[i + 8] == 0 && b[i + 9] == 0) {
					return orientacaoNoTiff(b, i + 10, fim);
				}
				i = fim;
			}
		}
		catch (RuntimeException e) {
			return 1;
		}
		return 1;
	}

	private static int orientacaoNoTiff(byte[] b, int tiff, int fim) {
		if (tiff + 8 > fim) {
			return 1;
		}
		boolean le;
		if (b[tiff] == 'I' && b[tiff + 1] == 'I') {
			le = true;
		}
		else if (b[tiff] == 'M' && b[tiff + 1] == 'M') {
			le = false;
		}
		else {
			return 1;
		}
		long deslocamento = u32(b, tiff + 4, le);
		if (deslocamento < 8 || deslocamento > fim - tiff - 2) {
			return 1;
		}
		int ifd = tiff + (int) deslocamento;
		int entradas = u16(b, ifd, le);
		for (int k = 0; k < entradas; k++) {
			int e = ifd + 2 + k * 12;
			if (e + 12 > fim) {
				return 1;
			}
			if (u16(b, e, le) == 0x0112) {
				int valor = u16(b, e + 8, le);
				return valor >= 1 && valor <= 8 ? valor : 1;
			}
		}
		return 1;
	}

	private static int u16(byte[] b, int i, boolean le) {
		int x = b[i] & 0xFF, y = b[i + 1] & 0xFF;
		return le ? x | (y << 8) : (x << 8) | y;
	}

	private static long u32(byte[] b, int i, boolean le) {
		long a = b[i] & 0xFF, c = b[i + 1] & 0xFF, d = b[i + 2] & 0xFF, e = b[i + 3] & 0xFF;
		return le ? a | (c << 8) | (d << 16) | (e << 24) : (a << 24) | (c << 16) | (d << 8) | e;
	}

	private static FalhaDeNegocio invalido(String mensagem) {
		return FalhaDeNegocio.invalido(List.of(new ErroDeCampo("arquivo", mensagem)));
	}
}
