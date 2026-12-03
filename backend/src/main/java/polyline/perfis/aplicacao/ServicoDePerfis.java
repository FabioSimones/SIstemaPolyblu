package polyline.perfis.aplicacao;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import polyline.perfis.LadoDoPerfil;
import polyline.perfis.Perfil;
import polyline.perfis.StatusDoPerfil;
import polyline.perfis.infra.PerfisJdbc;
import polyline.plataforma.web.FalhaDeNegocio;
import polyline.plataforma.web.FalhaDeNegocio.ErroDeCampo;

/**
 * Regras do cadastro de perfil e lados, válidas para qualquer chamador. A autorização por role fica nas regras de
 * acesso das rotas (Politicas). Mensagens iguais às da T01: dizem o problema e como resolver.
 *
 * <p>Limites de tamanho e de largura são escolhas técnicas reversíveis da T01, não regras industriais. Textos:
 * só os espaços das pontas são removidos; letras, caixa e zeros à esquerda ficam como digitados (L-186).
 */
@Service
public class ServicoDePerfis {

	public static final int LIMITE_CODIGO = 50;
	public static final int LIMITE_NOME = 200;
	public static final int LIMITE_IDENTIFICACAO = 200;
	/** Mesma precisão deve ser usada na coluna da OP que copiar a largura (RN-49). */
	public static final BigDecimal LARGURA_MAXIMA_MM = new BigDecimal("9999.99");

	static final String PERFIL_NAO_ENCONTRADO = "Este perfil não foi encontrado. Volte à lista de perfis e abra-o de novo.";
	static final String LADO_NAO_ENCONTRADO = "Este lado não foi encontrado no perfil. Volte ao perfil e abra o lado de novo.";
	static final String ALTERADO_POR_OUTRA_PESSOA =
			"Outra pessoa alterou este registro enquanto você editava. Abra-o de novo e refaça a alteração.";
	static final String LARGURA_ILEGIVEL =
			"Informe a largura só com números, usando vírgula ou ponto nos decimais (por exemplo, 72,5).";

	/** Só dígitos, com no máximo um separador decimal (vírgula ou ponto): sinal, milhar e letras ficam de fora. */
	private static final Pattern LARGURA = Pattern.compile("\\d+([.,]\\d+)?");
	/** Caracteres de controle (inclusive NUL, que o PostgreSQL recusa em text) e surrogates soltos. */
	private static final Pattern INVISIVEL = Pattern.compile("[\\p{Cntrl}\\p{Cs}]");
	/** Texto de largura maior que isto não é parseado (evita BigDecimal de milhões de dígitos). */
	private static final int TAMANHO_MAXIMO_DA_LARGURA = 20;

	private final PerfisJdbc perfis;

	public ServicoDePerfis(PerfisJdbc perfis) {
		this.perfis = perfis;
	}

	/** Todos os perfis, inclusive os inativos (RN-50), com seus lados. Uma só fotografia para perfis e lados. */
	@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
	public List<Perfil> listar() {
		return perfis.listar();
	}

	@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
	public Perfil obter(long id) {
		return perfis.obter(id).orElseThrow(() -> FalhaDeNegocio.naoEncontrado(PERFIL_NAO_ENCONTRADO));
	}

	/** Perfil novo nasce Ativo (RN-50). */
	@Transactional
	public Perfil criar(String codigo, String nome) {
		var erros = new ArrayList<ErroDeCampo>();
		String c = codigoDoPerfil(erros, codigo);
		String n = nomeDoPerfil(erros, nome);
		recusarSeHouver(erros);
		try {
			return obter(perfis.inserir(c, n));
		} catch (DuplicateKeyException e) {
			throw FalhaDeNegocio.conflito("codigo", codigoEmUso(c));
		}
	}

	@Transactional
	public Perfil alterar(long id, String codigo, String nome, Integer versao) {
		var erros = new ArrayList<ErroDeCampo>();
		String c = codigoDoPerfil(erros, codigo);
		String n = nomeDoPerfil(erros, nome);
		exigirVersao(erros, versao);
		recusarSeHouver(erros);
		try {
			if (!perfis.alterar(id, c, n, versao)) {
				throw conflitoOuInexistente(perfis.existe(id), PERFIL_NAO_ENCONTRADO);
			}
		} catch (DuplicateKeyException e) {
			throw FalhaDeNegocio.conflito("codigo", codigoEmUso(c));
		}
		return obter(id);
	}

	/** Ativo ↔ Inativo (RN-50). A inativação não remove nada: o perfil continua consultável. */
	@Transactional
	public Perfil alterarStatus(long id, StatusDoPerfil status, Integer versao) {
		var erros = new ArrayList<ErroDeCampo>();
		if (status == null) {
			erros.add(new ErroDeCampo("status", "Informe o status: Ativo ou Inativo."));
		}
		exigirVersao(erros, versao);
		recusarSeHouver(erros);
		if (!perfis.alterarStatus(id, status, versao)) {
			throw conflitoOuInexistente(perfis.existe(id), PERFIL_NAO_ENCONTRADO);
		}
		return obter(id);
	}

	@Transactional
	public LadoDoPerfil adicionarLado(long perfilId, String codigo, String identificacao, String larguraCorteMm) {
		var erros = new ArrayList<ErroDeCampo>();
		String c = codigoDoLado(erros, codigo);
		String i = identificacao(erros, identificacao);
		BigDecimal largura = largura(erros, larguraCorteMm);
		recusarSeHouver(erros);
		if (!perfis.existe(perfilId)) {
			throw FalhaDeNegocio.naoEncontrado(PERFIL_NAO_ENCONTRADO);
		}
		try {
			long id = perfis.inserirLado(perfilId, c, i, largura);
			return perfis.obterLado(perfilId, id).orElseThrow();
		} catch (DuplicateKeyException e) {
			throw FalhaDeNegocio.conflito("codigo", ladoEmUso(c));
		}
	}

	/** Um lado só é alterado pela rota do próprio perfil (A19). */
	@Transactional
	public LadoDoPerfil alterarLado(long perfilId, long ladoId, String codigo, String identificacao, String larguraCorteMm,
			Integer versao) {
		var erros = new ArrayList<ErroDeCampo>();
		String c = codigoDoLado(erros, codigo);
		String i = identificacao(erros, identificacao);
		BigDecimal largura = largura(erros, larguraCorteMm);
		exigirVersao(erros, versao);
		recusarSeHouver(erros);
		try {
			if (!perfis.alterarLado(perfilId, ladoId, c, i, largura, versao)) {
				throw conflitoOuInexistente(perfis.obterLado(perfilId, ladoId).isPresent(), LADO_NAO_ENCONTRADO);
			}
		} catch (DuplicateKeyException e) {
			throw FalhaDeNegocio.conflito("codigo", ladoEmUso(c));
		}
		return perfis.obterLado(perfilId, ladoId).orElseThrow();
	}

	/**
	 * Largura de corte em mm, recebida como texto. Vírgula ou ponto valem só como separador decimal ("72,5" e "72.5");
	 * mais de duas casas é recusado, nunca arredondado. Devolve escala 2, ou null (com o erro registrado).
	 */
	static BigDecimal largura(List<ErroDeCampo> erros, String texto) {
		String t = texto == null ? "" : texto.strip();
		BigDecimal valor = null;
		String erro;
		if (t.isEmpty()) {
			erro = "Informe a largura de corte em milímetros.";
		} else if (t.length() > TAMANHO_MAXIMO_DA_LARGURA) {
			erro = "A largura de corte pode ser no máximo 9999,99 mm.";
		} else if (!LARGURA.matcher(t).matches()) {
			erro = LARGURA_ILEGIVEL;
		} else {
			valor = new BigDecimal(t.replace(',', '.'));
			erro = valor.signum() <= 0 ? "A largura de corte deve ser maior que zero."
					: valor.compareTo(LARGURA_MAXIMA_MM) > 0 ? "A largura de corte pode ser no máximo 9999,99 mm."
					: valor.stripTrailingZeros().scale() > 2 ? "Use no máximo duas casas decimais na largura de corte."
					: null;
		}
		if (erro != null) {
			erros.add(new ErroDeCampo("larguraCorteMm", erro));
			return null;
		}
		return valor.setScale(2);
	}

	private static String codigoDoPerfil(List<ErroDeCampo> erros, String codigo) {
		return texto(erros, "codigo", codigo, LIMITE_CODIGO, "Informe o código industrial.", "O código pode ter no máximo %d caracteres.");
	}

	private static String nomeDoPerfil(List<ErroDeCampo> erros, String nome) {
		return texto(erros, "nome", nome, LIMITE_NOME, "Informe o nome do perfil.", "O nome pode ter no máximo %d caracteres.");
	}

	private static String codigoDoLado(List<ErroDeCampo> erros, String codigo) {
		return texto(erros, "codigo", codigo, LIMITE_CODIGO, "Informe o código do lado.", "O código do lado pode ter no máximo %d caracteres.");
	}

	private static String identificacao(List<ErroDeCampo> erros, String identificacao) {
		return texto(erros, "identificacao", identificacao, LIMITE_IDENTIFICACAO,
				"Informe a identificação do lado (por exemplo, interno).", "A identificação pode ter no máximo %d caracteres.");
	}

	/** Remove só os espaços das pontas; registra o erro de vazio ou de tamanho (em caracteres, como o CHECK do banco). */
	private static String texto(List<ErroDeCampo> erros, String campo, String valor, int limite, String vazio, String longo) {
		String limpo = valor == null ? "" : valor.strip();
		if (limpo.isEmpty()) {
			erros.add(new ErroDeCampo(campo, vazio));
		} else if (limpo.codePointCount(0, limpo.length()) > limite) {
			erros.add(new ErroDeCampo(campo, longo.formatted(limite)));
		} else if (INVISIVEL.matcher(limpo).find()) {
			erros.add(new ErroDeCampo(campo, "Remova as tabulações, quebras de linha ou outros caracteres invisíveis deste campo."));
		}
		return limpo;
	}

	private static void exigirVersao(List<ErroDeCampo> erros, Integer versao) {
		if (versao == null) {
			erros.add(new ErroDeCampo("versao", "Informe a versão do registro, recebida na última consulta."));
		}
	}

	private static void recusarSeHouver(List<ErroDeCampo> erros) {
		if (!erros.isEmpty()) {
			throw FalhaDeNegocio.invalido(erros);
		}
	}

	/** Nenhuma linha alterada: o registro existe (versão desatualizada, 409) ou não existe (404). */
	private static FalhaDeNegocio conflitoOuInexistente(boolean existe, String naoEncontrado) {
		return existe ? FalhaDeNegocio.conflito(null, ALTERADO_POR_OUTRA_PESSOA) : FalhaDeNegocio.naoEncontrado(naoEncontrado);
	}

	static String codigoEmUso(String codigo) {
		return "Já existe um perfil com o código “" + codigo + "”. Use outro código ou abra o perfil existente na lista.";
	}

	static String ladoEmUso(String codigo) {
		return "Este perfil já tem um lado com o código “" + codigo + "”. Use outro código ou edite o lado existente.";
	}
}
