package polyline.perfis;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import polyline.TesteDeIntegracao;
import polyline.identidade.Role;
import polyline.identidade.SessoesDeTeste;
import polyline.identidade.SessoesDeTeste.Sessao;
import polyline.identidade.infra.UsuariosJdbc;
import polyline.perfis.aplicacao.ServicoDePerfis;

/**
 * /api/perfis com PostgreSQL real, login real e CSRF obtido pelo fluxo verdadeiro (grupos B, E e partes de API do
 * grupo A de MAPA-TESTES-T01.md). Cada negação tem um controle positivo ou a conferência de que nada mudou.
 */
@TesteDeIntegracao
class PerfisApiTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	UsuariosJdbc usuarios;

	@Autowired
	PasswordEncoder codificador;

	@Autowired
	ServicoDePerfis servico;

	Sessao entrar(Role role) throws Exception {
		return SessoesDeTeste.entrar(mvc, usuarios, codificador, role);
	}

	static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder requisicao, String corpo) {
		return requisicao.contentType(MediaType.APPLICATION_JSON).content(corpo);
	}

	ResultActions problema(ResultActions resposta, int status, String titulo) throws Exception {
		return resposta.andExpect(status().is(status))
			.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
			.andExpect(jsonPath("$.title").value(titulo));
	}

	boolean existeCodigo(String codigo) {
		return servico.listar().stream().anyMatch(p -> p.codigo().equals(codigo));
	}

	Perfil perfilComLado(String prefixo) {
		Perfil perfil = servico.criar(PerfisServicoTest.unico(prefixo), "Alvo");
		servico.adicionarLado(perfil.id(), "AV20", "interno", "86");
		return servico.obter(perfil.id());
	}

	// --- Sem sessão ---------------------------------------------------------------------------------------------

	@ParameterizedTest(name = "B01/B03: GET {0} sem sessão")
	@ValueSource(strings = { "/api/perfis", "/api/perfis/1" })
	void B01_B03_consulta_sem_sessao_responde_401(String rota) throws Exception {
		problema(mvc.perform(get(rota)), 401, "Não autenticado");
	}

	@Test
	void B10_anonimo_nao_cadastra_nem_altera_mesmo_com_token_csrf_valido() throws Exception {
		var csrf = SessoesDeTeste.csrf(mvc);
		String codigo = PerfisServicoTest.unico("AN");
		Perfil alvo = perfilComLado("AN");
		LadoDoPerfil lado = alvo.lados().getFirst();

		problema(mvc.perform(json(csrf.em(post("/api/perfis")), "{\"codigo\":\"" + codigo + "\",\"nome\":\"Anon\"}")), 401, "Não autenticado");
		problema(mvc.perform(json(csrf.em(put("/api/perfis/" + alvo.id() + "/status")), "{\"status\":\"Inativo\",\"versao\":0}")), 401, "Não autenticado");
		problema(mvc.perform(json(csrf.em(put("/api/perfis/" + alvo.id() + "/lados/" + lado.id())),
				"{\"codigo\":\"AV20\",\"identificacao\":\"interno\",\"larguraCorteMm\":\"1\",\"versao\":0}")), 401, "Não autenticado");

		assertThat(existeCodigo(codigo)).isFalse();
		assertThat(servico.obter(alvo.id())).isEqualTo(alvo);
	}

	// --- Admin, Gerente e Supervisor ----------------------------------------------------------------------------

	@ParameterizedTest(name = "B17-B19: {0} cadastra e inativa")
	@EnumSource(value = Role.class, names = { "ADMIN", "GERENTE", "SUPERVISOR" })
	void B17_a_B19_admin_gerente_e_supervisor_cadastram_perfil_que_nasce_ativo_e_o_inativam(Role role) throws Exception {
		Sessao sessao = entrar(role);
		String codigo = PerfisServicoTest.unico("0" + role.name().substring(0, 2));

		String corpo = mvc.perform(json(sessao.em(post("/api/perfis")), "{\"codigo\":\"" + codigo + "\",\"nome\":\"Via HTTP\"}"))
			.andExpect(status().isCreated())
			.andExpect(header().string("Location", containsString("/api/perfis/")))
			.andExpect(jsonPath("$.codigo").value(codigo))
			.andExpect(jsonPath("$.status").value("Ativo"))
			.andExpect(jsonPath("$.versao").value(0))
			.andExpect(jsonPath("$.lados.length()").value(0))
			.andReturn().getResponse().getContentAsString();
		long id = Long.parseLong(com.jayway.jsonpath.JsonPath.read(corpo, "$.id").toString());

		mvc.perform(json(sessao.em(put("/api/perfis/" + id + "/status")), "{\"status\":\"Inativo\",\"versao\":0}"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.status").value("Inativo"))
			.andExpect(jsonPath("$.versao").value(1));
		assertThat(servico.obter(id).status()).isEqualTo(StatusDoPerfil.INATIVO);
	}

	@Test
	void A02_codigo_so_numerico_com_zero_a_esquerda_volta_como_texto_no_json() throws Exception {
		Sessao admin = entrar(Role.ADMIN);
		String codigo = "0" + (1000000 + (long) (Math.random() * 8999999));
		mvc.perform(json(admin.em(post("/api/perfis")), "{\"codigo\":\"" + codigo + "\",\"nome\":\"Zero\"}"))
			.andExpect(status().isCreated())
			.andExpect(content().string(containsString("\"codigo\":\"" + codigo + "\"")));
	}

	@Test
	void A03_codigo_duplicado_responde_409_com_a_mensagem_e_o_campo() throws Exception {
		Sessao gerente = entrar(Role.GERENTE);
		String codigo = PerfisServicoTest.unico("DP");
		servico.criar(codigo, "Primeiro");

		problema(mvc.perform(json(gerente.em(post("/api/perfis")), "{\"codigo\":\"" + codigo + "\",\"nome\":\"Segundo\"}")), 409, "Conflito")
			.andExpect(jsonPath("$.detail").value("Já existe um perfil com o código “" + codigo + "”. Use outro código ou abra o perfil existente na lista."))
			.andExpect(jsonPath("$.erros[0].campo").value("codigo"));
	}

	@Test
	void campos_obrigatorios_ausentes_respondem_400_com_a_lista_de_campos() throws Exception {
		Sessao supervisor = entrar(Role.SUPERVISOR);
		problema(mvc.perform(json(supervisor.em(post("/api/perfis")), "{}")), 400, "Dados inválidos")
			.andExpect(jsonPath("$.erros[*].campo").value(org.hamcrest.Matchers.contains("codigo", "nome")))
			.andExpect(jsonPath("$.erros[1].mensagem").value("Informe o nome do perfil."));
	}

	@Test
	void corpo_ilegivel_ou_status_desconhecido_responde_400_em_portugues_sem_ecoar_o_valor() throws Exception {
		Sessao admin = entrar(Role.ADMIN);
		Perfil perfil = servico.criar(PerfisServicoTest.unico("IL"), "Ilegivel");
		problema(mvc.perform(json(admin.em(put("/api/perfis/" + perfil.id() + "/status")), "{\"status\":\"Pendente-xyz\",\"versao\":0}")),
				400, "Dados inválidos")
			.andExpect(content().string(org.hamcrest.Matchers.not(containsString("Pendente-xyz"))));
		problema(mvc.perform(json(admin.em(post("/api/perfis")), "{nao e json")), 400, "Dados inválidos");
		assertThat(servico.obter(perfil.id()).status()).isEqualTo(StatusDoPerfil.ATIVO);
	}

	@Test
	void identificador_invalido_na_rota_responde_400_em_portugues_sem_ecoar_o_valor() throws Exception {
		Sessao operador = entrar(Role.OPERADOR);
		problema(mvc.perform(operador.em(get("/api/perfis/abc-marcador"))), 400, "Dados inválidos")
			.andExpect(content().string(org.hamcrest.Matchers.not(containsString("abc-marcador"))));
	}

	@Test
	void texto_com_nul_responde_400_e_nao_500() throws Exception {
		Sessao admin = entrar(Role.ADMIN);
		problema(mvc.perform(json(admin.em(post("/api/perfis")), "{\"codigo\":\"X\\u0000Y\",\"nome\":\"Nul\"}")), 400, "Dados inválidos")
			.andExpect(jsonPath("$.erros[0].campo").value("codigo"));
	}

	@Test
	void perfil_inexistente_responde_404_com_a_mensagem_da_T01() throws Exception {
		Sessao operador = entrar(Role.OPERADOR);
		problema(mvc.perform(operador.em(get("/api/perfis/" + Long.MAX_VALUE))), 404, "Não encontrado")
			.andExpect(jsonPath("$.detail").value("Este perfil não foi encontrado. Volte à lista de perfis e abra-o de novo."));
	}

	@Test
	void B23_largura_decimal_com_ponto_numero_json_ou_virgula_e_gravada_com_duas_casas() throws Exception {
		Sessao gerente = entrar(Role.GERENTE);
		Perfil perfil = servico.criar(PerfisServicoTest.unico("LH"), "Lado HTTP");
		String base = "/api/perfis/" + perfil.id() + "/lados";

		mvc.perform(json(gerente.em(post(base)), "{\"codigo\":\"AV30\",\"identificacao\":\"externo\",\"larguraCorteMm\":\"56.5\"}"))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.larguraCorteMm").value("56.50"))
			.andExpect(jsonPath("$.versao").value(0));
		mvc.perform(json(gerente.em(post(base)), "{\"codigo\":\"AV31\",\"identificacao\":\"externo\",\"larguraCorteMm\":56.5}"))
			.andExpect(status().isCreated()).andExpect(jsonPath("$.larguraCorteMm").value("56.50"));
		mvc.perform(json(gerente.em(post(base)), "{\"codigo\":\"AV32\",\"identificacao\":\"externo\",\"larguraCorteMm\":\"56,5\"}"))
			.andExpect(status().isCreated()).andExpect(jsonPath("$.larguraCorteMm").value("56.50"));

		assertThat(servico.obter(perfil.id()).lados()).extracting(LadoDoPerfil::larguraCorteMm).containsOnly(new BigDecimal("56.50"));
	}

	@ParameterizedTest(name = "B25-B29: largura [{0}]")
	@ValueSource(strings = { "1.234,5", "1,234.5", "72,5,0", "-5", "abc" })
	void B25_a_B29_largura_ambigua_ou_invalida_e_recusada_com_a_dica_e_nada_e_gravado(String largura) throws Exception {
		Sessao gerente = entrar(Role.GERENTE);
		Perfil perfil = servico.criar(PerfisServicoTest.unico("LI"), "Lado invalido");

		problema(mvc.perform(json(gerente.em(post("/api/perfis/" + perfil.id() + "/lados")),
				"{\"codigo\":\"AV30\",\"identificacao\":\"externo\",\"larguraCorteMm\":\"" + largura + "\"}")), 400, "Dados inválidos")
			.andExpect(jsonPath("$.detail").value(containsString("por exemplo, 72,5")))
			.andExpect(jsonPath("$.erros[0].campo").value("larguraCorteMm"));
		assertThat(servico.obter(perfil.id()).lados()).isEmpty();
	}

	@Test
	void A17_largura_com_tres_casas_e_recusada_pela_api_sem_arredondar() throws Exception {
		Sessao admin = entrar(Role.ADMIN);
		Perfil perfil = servico.criar(PerfisServicoTest.unico("L3"), "Tres casas");
		problema(mvc.perform(json(admin.em(post("/api/perfis/" + perfil.id() + "/lados")),
				"{\"codigo\":\"AV20\",\"identificacao\":\"interno\",\"larguraCorteMm\":\"86.555\"}")), 400, "Dados inválidos")
			.andExpect(jsonPath("$.detail").value("Use no máximo duas casas decimais na largura de corte."));
		assertThat(servico.obter(perfil.id()).lados()).isEmpty();
	}

	@Test
	void E01_supervisor_edita_perfil_e_lado_e_a_versao_antiga_e_recusada_sem_gravar() throws Exception {
		Perfil perfil = perfilComLado("ED");
		LadoDoPerfil lado = perfil.lados().getFirst();
		Sessao supervisor = entrar(Role.SUPERVISOR);
		String rotaLado = "/api/perfis/" + perfil.id() + "/lados/" + lado.id();

		mvc.perform(json(supervisor.em(put("/api/perfis/" + perfil.id())),
				"{\"codigo\":\"" + perfil.codigo() + "\",\"nome\":\"Depois\",\"versao\":" + perfil.versao() + "}"))
			.andExpect(status().isOk()).andExpect(jsonPath("$.nome").value("Depois")).andExpect(jsonPath("$.versao").value(1));
		mvc.perform(json(supervisor.em(put(rotaLado)),
				"{\"codigo\":\"AV20\",\"identificacao\":\"interno\",\"larguraCorteMm\":\"80\",\"versao\":" + lado.versao() + "}"))
			.andExpect(status().isOk()).andExpect(jsonPath("$.larguraCorteMm").value("80.00"));

		problema(mvc.perform(json(supervisor.em(put(rotaLado)),
				"{\"codigo\":\"AV20\",\"identificacao\":\"interno\",\"larguraCorteMm\":\"70\",\"versao\":" + lado.versao() + "}")), 409, "Conflito")
			.andExpect(jsonPath("$.detail").value(containsString("Outra pessoa alterou")));
		Perfil depois = servico.obter(perfil.id());
		assertThat(depois.nome()).isEqualTo("Depois");
		assertThat(depois.lados().getFirst().larguraCorteMm()).isEqualTo(new BigDecimal("80.00"));
	}

	@Test
	void A19_lado_de_outro_perfil_responde_404_pela_rota_deste_perfil() throws Exception {
		Perfil dono = perfilComLado("DN");
		Perfil outro = servico.criar(PerfisServicoTest.unico("OT"), "Outro");
		LadoDoPerfil lado = dono.lados().getFirst();
		Sessao admin = entrar(Role.ADMIN);

		problema(mvc.perform(json(admin.em(put("/api/perfis/" + outro.id() + "/lados/" + lado.id())),
				"{\"codigo\":\"AV20\",\"identificacao\":\"interno\",\"larguraCorteMm\":\"1\",\"versao\":" + lado.versao() + "}")), 404, "Não encontrado");
		assertThat(servico.obter(dono.id())).isEqualTo(dono);
	}

	// --- Operador e CSRF ----------------------------------------------------------------------------------------

	// Ajudante de operador (2026-12-02): as mesmas consultas da Laminação que o Operador, sem nenhuma escrita.
	@ParameterizedTest(name = "B21: {0} não cadastra perfil")
	@EnumSource(value = Role.class, names = { "OPERADOR", "AJUDANTE" })
	void B21_operador_e_ajudante_nao_cadastram_perfil_mesmo_com_requisicao_valida(Role role) throws Exception {
		Sessao operador = entrar(role);
		String codigo = PerfisServicoTest.unico("OP");

		problema(mvc.perform(json(operador.em(post("/api/perfis")), "{\"codigo\":\"" + codigo + "\",\"nome\":\"Tentativa\"}")), 403, "Acesso negado");
		assertThat(existeCodigo(codigo)).isFalse();
	}

	@ParameterizedTest(name = "B22: {0} só consulta")
	@EnumSource(value = Role.class, names = { "OPERADOR", "AJUDANTE" })
	void B22_operador_e_ajudante_nao_alteram_status_dados_nem_lados_supervisor_sim_e_eles_continuam_consultando(Role role) throws Exception {
		Perfil perfil = perfilComLado("AL");
		LadoDoPerfil lado = perfil.lados().getFirst();
		String rota = "/api/perfis/" + perfil.id();
		Sessao operador = entrar(role);

		problema(mvc.perform(json(operador.em(put(rota + "/status")), "{\"status\":\"Inativo\",\"versao\":0}")), 403, "Acesso negado");
		problema(mvc.perform(json(operador.em(put(rota)), "{\"codigo\":\"" + perfil.codigo() + "\",\"nome\":\"Mudado\",\"versao\":0}")), 403, "Acesso negado");
		problema(mvc.perform(json(operador.em(post(rota + "/lados")), "{\"codigo\":\"AV30\",\"identificacao\":\"externo\",\"larguraCorteMm\":\"56\"}")), 403, "Acesso negado");
		problema(mvc.perform(json(operador.em(put(rota + "/lados/" + lado.id())),
				"{\"codigo\":\"AV20\",\"identificacao\":\"interno\",\"larguraCorteMm\":\"80\",\"versao\":0}")), 403, "Acesso negado");
		assertThat(servico.obter(perfil.id())).isEqualTo(perfil);

		// Controle positivo: a mesma alteração de status, feita por Supervisor, inativa.
		Sessao supervisor = entrar(Role.SUPERVISOR);
		mvc.perform(json(supervisor.em(put(rota + "/status")), "{\"status\":\"Inativo\",\"versao\":0}"))
			.andExpect(status().isOk()).andExpect(jsonPath("$.status").value("Inativo"));

		// O operador continua consultando o perfil inativo e seus lados (CA-57, RN-50).
		mvc.perform(operador.em(get(rota)))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.codigo").value(perfil.codigo()))
			.andExpect(jsonPath("$.status").value("Inativo"))
			.andExpect(jsonPath("$.lados[0].codigo").value("AV20"))
			.andExpect(jsonPath("$.lados[0].larguraCorteMm").value("86.00"));
		mvc.perform(operador.em(get("/api/perfis")))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$[*].codigo", hasItem(perfil.codigo())));
	}

	@Test
	void E02_alteracao_sem_token_csrf_responde_403_e_nada_e_gravado() throws Exception {
		Sessao admin = entrar(Role.ADMIN);
		String codigo = PerfisServicoTest.unico("AF");
		Perfil perfil = servico.criar(PerfisServicoTest.unico("AF"), "Sem token");

		problema(mvc.perform(json(admin.semCsrf(post("/api/perfis")), "{\"codigo\":\"" + codigo + "\",\"nome\":\"Sem token\"}")),
				403, "Token CSRF ausente ou inválido");
		problema(mvc.perform(json(admin.semCsrf(put("/api/perfis/" + perfil.id() + "/status")), "{\"status\":\"Inativo\",\"versao\":0}")),
				403, "Token CSRF ausente ou inválido");

		assertThat(existeCodigo(codigo)).isFalse();
		assertThat(servico.obter(perfil.id()).status()).isEqualTo(StatusDoPerfil.ATIVO);
	}
}
