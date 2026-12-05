package polyline.mural.aplicacao;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;
import polyline.mural.infra.InformativosJdbc;
import polyline.mural.infra.InformativosJdbc.Dados;
import polyline.mural.infra.InformativosJdbc.Informativo;
import polyline.plataforma.imagens.ProcessadorDeImagens;
import polyline.plataforma.web.FalhaDeNegocio;
import polyline.plataforma.web.FalhaDeNegocio.ErroDeCampo;

/**
 * Informativos do mural (U-37): Admin, Gerente e Supervisor cadastram, editam, publicam e retiram (a política fica nas regras de
 * acesso). Período em datas inclusivas no fuso da empresa. Texto simples. Sem exclusão.
 */
@Service
public class ServicoDeInformativos {

	public enum Situacao { Rascunho, Agendado, Vigente, Encerrado }

	/** Entrada da API, antes da validação. */
	public record Pedido(String titulo, String texto, LocalDate inicio, LocalDate termino, Integer ordem, String descricaoDaImagem) {
	}

	static final String ALTERADO = "O informativo foi alterado por outra pessoa. Atualize a página e confira antes de salvar de novo.";
	static final String NAO_ENCONTRADO = "Informativo não encontrado. Volte à lista e abra de novo.";

	private final InformativosJdbc informativos;
	private final ProcessadorDeImagens processador;
	private final Clock relogio;

	public ServicoDeInformativos(InformativosJdbc informativos, ProcessadorDeImagens processador, Clock relogio) {
		this.informativos = informativos;
		this.processador = processador;
		this.relogio = relogio;
	}

	public LocalDate hoje() {
		return LocalDate.now(relogio);
	}

	public Situacao situacao(Informativo informativo) {
		LocalDate hoje = hoje();
		if (!informativo.publicado()) {
			return Situacao.Rascunho;
		}
		if (hoje.isBefore(informativo.inicio())) {
			return Situacao.Agendado;
		}
		return hoje.isAfter(informativo.termino()) ? Situacao.Encerrado : Situacao.Vigente;
	}

	public List<Informativo> vigentes() {
		return informativos.vigentes(hoje());
	}

	public List<Informativo> listar() {
		return informativos.listar();
	}

	public Informativo obter(long id) {
		return informativos.obter(id).orElseThrow(() -> FalhaDeNegocio.naoEncontrado(NAO_ENCONTRADO));
	}

	public Informativo cadastrar(Pedido pedido, long autor) {
		return obter(informativos.inserir(validar(pedido), autor));
	}

	public Informativo alterar(long id, Pedido pedido, int versao, long autor) {
		Dados dados = validar(pedido);
		obter(id);
		exigir(informativos.alterar(id, dados, versao, autor));
		return obter(id);
	}

	public Informativo publicar(long id, boolean publicado, int versao, long autor) {
		obter(id);
		exigir(informativos.publicar(id, publicado, versao, autor));
		return obter(id);
	}

	/** O processamento acontece antes da gravação (fora de transação). */
	public Informativo trocarImagem(long id, byte[] arquivo, int versao, long autor) {
		obter(id);
		byte[] jpeg = processador.ilustracao(arquivo);
		exigir(informativos.trocarImagem(id, jpeg, versao, autor));
		return obter(id);
	}

	public Informativo removerImagem(long id, int versao, long autor) {
		obter(id);
		exigir(informativos.trocarImagem(id, null, versao, autor));
		return obter(id);
	}

	/**
	 * Imagem pela chave: quem gerencia informativos vê qualquer uma; os demais, só a de informativo publicado e dentro do
	 * período. Fora disso, vazio (404, sem dizer se existe).
	 */
	public Optional<byte[]> imagem(UUID chave, boolean gestor) {
		return informativos.imagem(chave, gestor, hoje());
	}

	private static void exigir(boolean gravou) {
		if (!gravou) {
			throw FalhaDeNegocio.conflito("versao", ALTERADO);
		}
	}

	static Dados validar(Pedido pedido) {
		List<ErroDeCampo> erros = new ArrayList<>();
		String titulo = texto(pedido.titulo(), false);
		if (titulo == null) {
			erros.add(new ErroDeCampo("titulo", "Informe o título."));
		}
		else if (titulo.length() > 120) {
			erros.add(new ErroDeCampo("titulo", "O título pode ter no máximo 120 caracteres."));
		}
		else if (temControle(titulo, false)) {
			erros.add(new ErroDeCampo("titulo", "O título tem caracteres não permitidos. Digite-o de novo, sem colar formatação."));
		}
		String corpo = texto(pedido.texto(), true);
		if (corpo == null) {
			erros.add(new ErroDeCampo("texto", "Informe o texto."));
		}
		else if (corpo.length() > 2000) {
			erros.add(new ErroDeCampo("texto", "O texto pode ter no máximo 2000 caracteres."));
		}
		else if (temControle(corpo, true)) {
			erros.add(new ErroDeCampo("texto", "O texto tem caracteres não permitidos. Digite-o de novo, sem colar formatação."));
		}
		if (pedido.inicio() == null) {
			erros.add(new ErroDeCampo("inicio", "Informe a data de início."));
		}
		if (pedido.termino() == null) {
			erros.add(new ErroDeCampo("termino", "Informe a data de término."));
		}
		else if (pedido.inicio() != null && pedido.termino().isBefore(pedido.inicio())) {
			erros.add(new ErroDeCampo("termino", "O término precisa ser no mesmo dia do início ou depois dele."));
		}
		if (pedido.ordem() == null || pedido.ordem() < 1 || pedido.ordem() > 999) {
			erros.add(new ErroDeCampo("ordem", "Informe a ordem de exibição, de 1 a 999 (o 1 aparece primeiro)."));
		}
		String descricao = texto(pedido.descricaoDaImagem(), false);
		if (descricao != null && descricao.length() > 250) {
			erros.add(new ErroDeCampo("descricaoDaImagem", "A descrição da imagem pode ter no máximo 250 caracteres."));
		}
		else if (descricao != null && temControle(descricao, false)) {
			erros.add(new ErroDeCampo("descricaoDaImagem", "A descrição tem caracteres não permitidos. Digite-a de novo, sem colar formatação."));
		}
		if (!erros.isEmpty()) {
			throw FalhaDeNegocio.invalido(erros);
		}
		return new Dados(titulo, corpo, pedido.inicio(), pedido.termino(), pedido.ordem(), descricao);
	}

	/** Sem espaços nas pontas; vazio vira nulo. No texto, quebras de linha passam a {@code \n}. */
	private static String texto(String valor, boolean multilinha) {
		if (valor == null) {
			return null;
		}
		String normalizado = (multilinha ? valor.replace("\r\n", "\n").replace('\r', '\n') : valor).strip();
		return normalizado.isEmpty() ? null : normalizado;
	}

	/** Caracteres de controle e de formato (largura zero, inversão bidirecional); no texto, quebra de linha é aceita. */
	private static boolean temControle(String valor, boolean multilinha) {
		return valor.codePoints().anyMatch(c -> !(multilinha && c == '\n')
				&& (Character.getType(c) == Character.CONTROL || Character.getType(c) == Character.FORMAT
						|| Character.getType(c) == Character.LINE_SEPARATOR || Character.getType(c) == Character.PARAGRAPH_SEPARATOR));
	}
}
