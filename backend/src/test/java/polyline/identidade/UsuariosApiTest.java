package polyline.identidade;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Set;
import java.util.UUID;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import polyline.TesteDeIntegracao;
import polyline.identidade.SessoesDeTeste.Sessao;
import polyline.identidade.aplicacao.ServicoDeUsuarios;
import polyline.identidade.infra.UsuariosJdbc;

/** Administração de usuários pela API, com login e CSRF reais: matriz de permissões, sessões, primeiro acesso e histórico. */
@TesteDeIntegracao
class UsuariosApiTest {

	static final String SENHA_TEMPORARIA = "Temporaria-123";
	static final String NOVA_SENHA = "Nova-senha-do-teste-1";

	@Autowired
	MockMvc mvc;

	@Autowired
	UsuariosJdbc usuarios;

	@Autowired
	PasswordEncoder codificador;

	@Autowired
	JdbcClient jdbc;

	Sessao entrar(Role role) throws Exception {
		return SessoesDeTeste.entrar(mvc, usuarios, codificador, role);
	}

	long id(String nome) {
		return jdbc.sql("SELECT id FROM usuarios WHERE nome_usuario = :n").param("n", nome).query(Long.class).single();
	}

	int versao(String nome) {
		return jdbc.sql("SELECT versao FROM usuarios WHERE nome_usuario = :n").param("n", nome).query(Integer.class).single();
	}

	String conta(Role... roles) {
		String nome = UsuariosDeTeste.criar(usuarios, codificador, roles[0]);
		for (Role extra : List.of(roles).subList(1, roles.length)) {
			jdbc.sql("INSERT INTO usuario_roles (usuario_id, role) VALUES (:id, :r)").param("id", id(nome)).param("r", extra.name()).update();
		}
		return nome;
	}

	static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder r, String corpo) {
		return r.contentType(MediaType.APPLICATION_JSON).content(corpo);
	}

	MockHttpServletRequestBuilder situacao(Sessao s, String alvo, String situacao) {
		return s.em(json(put("/api/usuarios/" + id(alvo) + "/situacao"), "{\"situacao\":\"" + situacao + "\",\"versao\":" + versao(alvo) + "}"));
	}

	MockHttpServletRequestBuilder perfil(Sessao s, String alvo, String perfil) {
		return s.em(json(put("/api/usuarios/" + id(alvo) + "/perfil"), "{\"perfil\":\"" + perfil + "\",\"versao\":" + versao(alvo) + "}"));
	}

	/** Cadastro válido: nome completo e data de nascimento são obrigatórios (fictícios). */
	static String novo(String perfil) {
		return "{\"usuario\":\"n-" + UUID.randomUUID().toString().substring(0, 8) + "\",\"perfil\":\"" + perfil
				+ "\",\"senhaTemporaria\":\"" + SENHA_TEMPORARIA + "\",\"nomeCompleto\":\"Pessoa Fictícia de Teste\",\"dataNascimento\":\"1990-05-03\"}";
	}

	// ---- Matriz de permissões (acesso direto por id) ----

	@ParameterizedTest(name = "{0} consulta conta {1}: {2}")
	@CsvSource({
			"ADMIN, ADMIN, 200", "ADMIN, GERENTE, 200", "ADMIN, SUPERVISOR, 200", "ADMIN, OPERADOR, 200", "ADMIN, AJUDANTE, 200",
			"GERENTE, ADMIN, 404", "GERENTE, GERENTE, 404", "GERENTE, SUPERVISOR, 200", "GERENTE, OPERADOR, 200", "GERENTE, AJUDANTE, 200",
			"SUPERVISOR, ADMIN, 404", "SUPERVISOR, GERENTE, 404", "SUPERVISOR, SUPERVISOR, 404", "SUPERVISOR, OPERADOR, 200", "SUPERVISOR, AJUDANTE, 200",
			"OPERADOR, ADMIN, 403", "OPERADOR, GERENTE, 403", "OPERADOR, SUPERVISOR, 403", "OPERADOR, OPERADOR, 403", "OPERADOR, AJUDANTE, 403",
			"AJUDANTE, ADMIN, 403", "AJUDANTE, GERENTE, 403", "AJUDANTE, SUPERVISOR, 403", "AJUDANTE, OPERADOR, 403", "AJUDANTE, AJUDANTE, 403" })
	void matriz_de_consulta_e_alteracao_por_id(Role gestor, Role alvo, int esperado) throws Exception {
		Sessao s = entrar(gestor);
		String nome = conta(alvo);
		mvc.perform(s.em(get("/api/usuarios/" + id(nome)))).andExpect(status().is(esperado));
		mvc.perform(s.em(get("/api/usuarios/" + id(nome) + "/eventos"))).andExpect(status().is(esperado));
		int versaoAntes = versao(nome);
		mvc.perform(situacao(s, nome, "Inativo")).andExpect(status().is(esperado));
		// Recusado: nada gravado.
		if (esperado != 200) {
			assertThat(versao(nome)).isEqualTo(versaoAntes);
		}
	}

	@ParameterizedTest(name = "{0} cadastra {1}: {2}")
	@CsvSource({
			"ADMIN, Admin, 201", "ADMIN, Gerente, 201", "ADMIN, Supervisor, 201", "ADMIN, Operador, 201", "ADMIN, Ajudante de operador, 201",
			"GERENTE, Admin, 403", "GERENTE, Gerente, 403", "GERENTE, Supervisor, 201", "GERENTE, Operador, 201", "GERENTE, Ajudante de operador, 201",
			"SUPERVISOR, Admin, 403", "SUPERVISOR, Gerente, 403", "SUPERVISOR, Supervisor, 403", "SUPERVISOR, Operador, 201",
			"SUPERVISOR, Ajudante de operador, 201",
			"OPERADOR, Operador, 403", "OPERADOR, Ajudante de operador, 403", "AJUDANTE, Ajudante de operador, 403", "AJUDANTE, Operador, 403" })
	void matriz_de_cadastro_por_perfil(Role gestor, String perfil, int esperado) throws Exception {
		mvc.perform(entrar(gestor).em(json(post("/api/usuarios"), novo(perfil)))).andExpect(status().is(esperado));
	}

	@Test
	void perfis_atribuiveis_seguem_a_hierarquia() throws Exception {
		mvc.perform(entrar(Role.ADMIN).em(get("/api/usuarios/perfis-atribuiveis")))
			.andExpect(content().json("[\"Admin\",\"Gerente\",\"Supervisor\",\"Operador\",\"Ajudante de operador\"]", true));
		mvc.perform(entrar(Role.GERENTE).em(get("/api/usuarios/perfis-atribuiveis")))
			.andExpect(content().json("[\"Supervisor\",\"Operador\",\"Ajudante de operador\"]", true));
		mvc.perform(entrar(Role.SUPERVISOR).em(get("/api/usuarios/perfis-atribuiveis")))
			.andExpect(content().json("[\"Operador\",\"Ajudante de operador\"]", true));
		mvc.perform(entrar(Role.OPERADOR).em(get("/api/usuarios/perfis-atribuiveis"))).andExpect(status().isForbidden());
		mvc.perform(entrar(Role.AJUDANTE).em(get("/api/usuarios/perfis-atribuiveis"))).andExpect(status().isForbidden());
	}

	@ParameterizedTest(name = "{0} promove Ajudante a Operador")
	@CsvSource({ "ADMIN", "GERENTE", "SUPERVISOR" })
	void supervisor_gerente_e_admin_promovem_ajudante_a_operador_e_a_sessao_antiga_cai(Role gestor) throws Exception {
		String ajudante = conta(Role.AJUDANTE);
		Sessao antiga = SessoesDeTeste.entrarComo(mvc, ajudante, UsuariosDeTeste.SENHA);
		mvc.perform(perfil(entrar(gestor), ajudante, "Operador")).andExpect(status().isOk())
			.andExpect(jsonPath("$.perfis").value(org.hamcrest.Matchers.contains("Operador")));
		assertThat(usuarios.roles(ajudante)).containsExactly(Role.OPERADOR);
		mvc.perform(antiga.em(get("/api/auth/eu"))).andExpect(status().isUnauthorized());
		mvc.perform(entrar(Role.ADMIN).em(get("/api/usuarios/" + id(ajudante) + "/eventos")))
			.andExpect(jsonPath("$[0].acao").value("TROCA_DE_PERFIL"))
			.andExpect(jsonPath("$[0].de").value("Ajudante de operador")).andExpect(jsonPath("$[0].para").value("Operador"));
	}

	@Test
	void autopromocao_e_promocao_acima_da_hierarquia_sao_recusadas_sem_gravar() throws Exception {
		// Ajudante e Operador não administram contas, nem a própria.
		for (Role semGestao : List.of(Role.AJUDANTE, Role.OPERADOR)) {
			Sessao s = entrar(semGestao);
			int antes = versao(s.usuario());
			mvc.perform(perfil(s, s.usuario(), "Operador")).andExpect(status().isForbidden());
			mvc.perform(perfil(s, s.usuario(), "Admin")).andExpect(status().isForbidden());
			assertThat(versao(s.usuario())).isEqualTo(antes);
			assertThat(usuarios.roles(s.usuario())).containsExactly(semGestao);
		}
		// Supervisor não se promove e não promove Ajudante acima de Operador.
		Sessao supervisor = entrar(Role.SUPERVISOR);
		mvc.perform(perfil(supervisor, supervisor.usuario(), "Gerente")).andExpect(status().isForbidden())
			.andExpect(jsonPath("$.detail").value(ServicoDeUsuarios.PROPRIA_CONTA));
		String ajudante = conta(Role.AJUDANTE);
		for (String acima : List.of("Supervisor", "Gerente", "Admin")) {
			mvc.perform(perfil(supervisor, ajudante, acima)).andExpect(status().isForbidden());
		}
		// Gerente promove Ajudante até Supervisor, nunca a Gerente ou Admin.
		Sessao gerente = entrar(Role.GERENTE);
		for (String acima : List.of("Gerente", "Admin")) {
			mvc.perform(perfil(gerente, ajudante, acima)).andExpect(status().isForbidden());
		}
		assertThat(usuarios.roles(ajudante)).containsExactly(Role.AJUDANTE);
	}

	@Test
	void ajudante_consulta_perfis_como_o_operador_mas_nao_entra_na_administracao() throws Exception {
		Sessao ajudante = entrar(Role.AJUDANTE);
		mvc.perform(ajudante.em(get("/api/perfis"))).andExpect(status().isOk());
		mvc.perform(ajudante.em(get("/api/usuarios"))).andExpect(status().isForbidden());
		String operador = conta(Role.OPERADOR);
		mvc.perform(ajudante.em(get("/api/usuarios/" + id(operador)))).andExpect(status().isForbidden());
		mvc.perform(ajudante.em(json(post("/api/usuarios"), novo("Ajudante de operador")))).andExpect(status().isForbidden());
		mvc.perform(situacao(ajudante, operador, "Inativo")).andExpect(status().isForbidden());
		mvc.perform(ajudante.em(json(put("/api/usuarios/" + id(operador) + "/dados-pessoais"), "{\"telefone\":\"11912345678\",\"versao\":0}")))
			.andExpect(status().isForbidden());
		mvc.perform(ajudante.em(get("/api/auth/eu"))).andExpect(jsonPath("$.roles[0]").value("Ajudante de operador"));
	}

	@Test
	void promocao_indevida_e_recusada_sem_gravar() throws Exception {
		Sessao gerente = entrar(Role.GERENTE);
		String operador = conta(Role.OPERADOR);
		for (String acima : List.of("Gerente", "Admin")) {
			mvc.perform(perfil(gerente, operador, acima)).andExpect(status().isForbidden())
				.andExpect(jsonPath("$.title").value("Acesso negado"))
				.andExpect(jsonPath("$.detail").value(ServicoDeUsuarios.perfilProibido(Role.valueOf(acima.toUpperCase()))));
		}
		Sessao supervisor = entrar(Role.SUPERVISOR);
		mvc.perform(perfil(supervisor, operador, "Supervisor")).andExpect(status().isForbidden());
		assertThat(usuarios.roles(operador)).containsExactly(Role.OPERADOR);
		// Gerente promove Operador a Supervisor: permitido.
		mvc.perform(perfil(gerente, operador, "Supervisor")).andExpect(status().isOk()).andExpect(jsonPath("$.perfis[0]").value("Supervisor"));
	}

	@Test
	void conta_com_varias_roles_so_e_gerenciada_se_todas_estiverem_na_hierarquia() throws Exception {
		String misto = conta(Role.OPERADOR, Role.GERENTE);
		Sessao gerente = entrar(Role.GERENTE);
		mvc.perform(gerente.em(get("/api/usuarios/" + id(misto)))).andExpect(status().isNotFound());
		mvc.perform(gerente.em(get("/api/usuarios"))).andExpect(jsonPath("$[*].usuario", not(hasItem(misto))));
		mvc.perform(perfil(gerente, misto, "Operador")).andExpect(status().isNotFound());
		// O Admin gerencia e, ao trocar o perfil, a conta fica com uma role só.
		mvc.perform(perfil(entrar(Role.ADMIN), misto, "Operador")).andExpect(status().isOk());
		assertThat(usuarios.roles(misto)).containsExactly(Role.OPERADOR);
	}

	@Test
	void lista_traz_so_as_contas_gerenciaveis_sem_a_propria_e_sem_senha() throws Exception {
		Sessao supervisor = entrar(Role.SUPERVISOR);
		String operador = conta(Role.OPERADOR);
		String gerente = conta(Role.GERENTE);
		mvc.perform(supervisor.em(get("/api/usuarios")))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$[*].usuario", hasItem(operador)))
			.andExpect(jsonPath("$[*].usuario", not(hasItem(gerente))))
			.andExpect(jsonPath("$[*].usuario", not(hasItem(supervisor.usuario()))))
			.andExpect(jsonPath("$[*].perfis[*]", not(hasItem("Gerente"))))
			.andExpect(content().string(not(containsString("senha"))))
			.andExpect(content().string(not(containsString("bcrypt"))));
	}

	@Test
	void a_propria_conta_nao_e_inativada_nem_tem_o_perfil_trocado() throws Exception {
		Sessao admin = entrar(Role.ADMIN);
		mvc.perform(situacao(admin, admin.usuario(), "Inativo")).andExpect(status().isForbidden())
			.andExpect(jsonPath("$.detail").value(ServicoDeUsuarios.PROPRIA_CONTA));
		mvc.perform(perfil(admin, admin.usuario(), "Operador")).andExpect(status().isForbidden());
		mvc.perform(admin.em(get("/api/auth/eu"))).andExpect(status().isOk());
	}

	// ---- Sessão e CSRF ----

	@Test
	void sem_sessao_401_e_sem_csrf_403_sem_gravar() throws Exception {
		String alvo = conta(Role.OPERADOR);
		mvc.perform(get("/api/usuarios")).andExpect(status().isUnauthorized());
		mvc.perform(SessoesDeTeste.csrf(mvc).em(json(post("/api/usuarios"), novo("Operador")))).andExpect(status().isUnauthorized());
		Sessao admin = entrar(Role.ADMIN);
		int antes = versao(alvo);
		mvc.perform(admin.semCsrf(json(put("/api/usuarios/" + id(alvo) + "/situacao"), "{\"situacao\":\"Inativo\",\"versao\":" + antes + "}")))
			.andExpect(status().isForbidden()).andExpect(jsonPath("$.title").value("Token CSRF ausente ou inválido"));
		assertThat(versao(alvo)).isEqualTo(antes);
	}

	@Test
	void usuario_conectado_inativado_por_outro_gestor_perde_a_sessao_e_reativacao_nao_a_devolve() throws Exception {
		String operador = conta(Role.OPERADOR);
		Sessao conectado = SessoesDeTeste.entrarComo(mvc, operador, UsuariosDeTeste.SENHA);
		mvc.perform(conectado.em(get("/api/perfis"))).andExpect(status().isOk());

		Sessao supervisor = entrar(Role.SUPERVISOR);
		mvc.perform(situacao(supervisor, operador, "Inativo")).andExpect(status().isOk()).andExpect(jsonPath("$.situacao").value("Inativo"));

		// A requisição seguinte da sessão antiga é recusada e a sessão é encerrada.
		mvc.perform(conectado.em(get("/api/perfis"))).andExpect(status().isUnauthorized());
		assertThat(conectado.sessao().isInvalid()).isTrue();
		assertThat(SessoesDeTeste.login(mvc, operador, UsuariosDeTeste.SENHA).getResponse().getStatus()).isEqualTo(401);

		mvc.perform(situacao(supervisor, operador, "Ativo")).andExpect(status().isOk()).andExpect(jsonPath("$.situacao").value("Ativo"));
		mvc.perform(conectado.em(get("/api/auth/eu"))).andExpect(status().isUnauthorized());
		mvc.perform(SessoesDeTeste.entrarComo(mvc, operador, UsuariosDeTeste.SENHA).em(get("/api/perfis"))).andExpect(status().isOk());
	}

	@Test
	void troca_de_perfil_encerra_as_sessoes_anteriores() throws Exception {
		String alvo = conta(Role.SUPERVISOR);
		Sessao antiga = SessoesDeTeste.entrarComo(mvc, alvo, UsuariosDeTeste.SENHA);
		mvc.perform(perfil(entrar(Role.GERENTE), alvo, "Operador")).andExpect(status().isOk());

		mvc.perform(antiga.em(get("/api/auth/eu"))).andExpect(status().isUnauthorized());
		mvc.perform(SessoesDeTeste.entrarComo(mvc, alvo, UsuariosDeTeste.SENHA).em(get("/api/auth/eu")))
			.andExpect(jsonPath("$.roles[0]").value("Operador"));
	}

	@Test
	void renomear_encerra_as_sessoes_e_o_login_passa_a_ser_pelo_novo_nome() throws Exception {
		String alvo = conta(Role.ADMIN);
		Sessao antiga = SessoesDeTeste.entrarComo(mvc, alvo, UsuariosDeTeste.SENHA);
		String novo = alvo + ".r";
		mvc.perform(entrar(Role.ADMIN).em(json(put("/api/usuarios/" + id(alvo)), "{\"usuario\":\"" + novo + "\",\"versao\":" + versao(alvo) + "}")))
			.andExpect(status().isOk()).andExpect(jsonPath("$.usuario").value(novo));
		mvc.perform(antiga.em(get("/api/auth/eu"))).andExpect(status().isUnauthorized());
		assertThat(SessoesDeTeste.login(mvc, alvo, UsuariosDeTeste.SENHA).getResponse().getStatus()).isEqualTo(401);
		mvc.perform(SessoesDeTeste.entrarComo(mvc, novo, UsuariosDeTeste.SENHA).em(get("/api/auth/eu"))).andExpect(jsonPath("$.usuario").value(novo));
	}

	@Test
	void erro_de_senha_de_outra_pessoa_nao_derruba_a_sessao() throws Exception {
		Sessao s = entrar(Role.OPERADOR);
		assertThat(SessoesDeTeste.login(mvc, s.usuario(), "senha-errada-qualquer").getResponse().getStatus()).isEqualTo(401);
		mvc.perform(s.em(get("/api/auth/eu"))).andExpect(status().isOk());
	}

	@Test
	void gestor_rebaixado_perde_a_sessao_antes_de_alterar_outra_conta() throws Exception {
		Sessao gerente = entrar(Role.GERENTE);
		String operador = conta(Role.OPERADOR);
		mvc.perform(perfil(entrar(Role.ADMIN), gerente.usuario(), "Operador")).andExpect(status().isOk());
		mvc.perform(situacao(gerente, operador, "Inativo")).andExpect(status().isUnauthorized());
		mvc.perform(get("/api/usuarios/" + id(operador))).andExpect(status().isUnauthorized());
		assertThat(jdbc.sql("SELECT ativo FROM usuarios WHERE id = :id").param("id", id(operador)).query(Boolean.class).single()).isTrue();
	}

	// ---- Primeiro acesso ----

	@Test
	void primeiro_acesso_exige_a_troca_da_senha_temporaria_antes_dos_modulos() throws Exception {
		String corpo = mvc.perform(entrar(Role.SUPERVISOR).em(json(post("/api/usuarios"), novo("Operador"))))
			.andExpect(status().isCreated())
			.andExpect(header().string("Location", containsString("/api/usuarios/")))
			.andExpect(jsonPath("$.trocaDeSenhaPendente").value(true))
			.andExpect(content().string(not(containsString(SENHA_TEMPORARIA))))
			.andReturn().getResponse().getContentAsString();
		String nome = JsonPath.read(corpo, "$.usuario");

		Sessao primeiro = SessoesDeTeste.entrarComo(mvc, nome, SENHA_TEMPORARIA);
		mvc.perform(primeiro.em(get("/api/auth/eu")))
			.andExpect(jsonPath("$.trocaDeSenhaObrigatoria").value(true))
			.andExpect(jsonPath("$.roles").isEmpty());
		mvc.perform(primeiro.em(get("/api/perfis"))).andExpect(status().isForbidden());
		mvc.perform(primeiro.em(get("/api/usuarios"))).andExpect(status().isForbidden());

		// Senha atual errada: 400 no campo (a sessão continua); nova igual à atual ou curta: 400.
		mvc.perform(primeiro.em(json(post("/api/auth/senha"), "{\"senhaAtual\":\"errada-errada-1\",\"novaSenha\":\"" + NOVA_SENHA + "\"}")))
			.andExpect(status().isBadRequest()).andExpect(jsonPath("$.erros[0].campo").value("senhaAtual"));
		mvc.perform(primeiro.em(json(post("/api/auth/senha"), "{\"senhaAtual\":\"" + SENHA_TEMPORARIA + "\",\"novaSenha\":\"" + SENHA_TEMPORARIA + "\"}")))
			.andExpect(status().isBadRequest()).andExpect(jsonPath("$.erros[0].campo").value("novaSenha"));
		mvc.perform(primeiro.em(json(post("/api/auth/senha"), "{\"senhaAtual\":\"" + SENHA_TEMPORARIA + "\",\"novaSenha\":\"curta\"}")))
			.andExpect(status().isBadRequest()).andExpect(jsonPath("$.erros[0].mensagem").value("A senha deve ter pelo menos 12 caracteres."));
		mvc.perform(primeiro.em(get("/api/auth/eu"))).andExpect(status().isOk());

		mvc.perform(primeiro.em(json(post("/api/auth/senha"), "{\"senhaAtual\":\"" + SENHA_TEMPORARIA + "\",\"novaSenha\":\"" + NOVA_SENHA + "\"}")))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.trocaDeSenhaObrigatoria").value(false))
			.andExpect(jsonPath("$.roles[0]").value("Operador"));
		// A mesma sessão (com novo identificador) passa a acessar os módulos.
		mvc.perform(primeiro.em(get("/api/perfis"))).andExpect(status().isOk());

		assertThat(SessoesDeTeste.login(mvc, nome, SENHA_TEMPORARIA).getResponse().getStatus()).isEqualTo(401);
		mvc.perform(SessoesDeTeste.entrarComo(mvc, nome, NOVA_SENHA).em(get("/api/auth/eu")))
			.andExpect(jsonPath("$.trocaDeSenhaObrigatoria").value(false));
	}

	@Test
	void troca_da_propria_senha_encerra_as_outras_sessoes_e_exige_csrf() throws Exception {
		String nome = conta(Role.OPERADOR);
		Sessao a = SessoesDeTeste.entrarComo(mvc, nome, UsuariosDeTeste.SENHA);
		Sessao b = SessoesDeTeste.entrarComo(mvc, nome, UsuariosDeTeste.SENHA);
		String corpo = "{\"senhaAtual\":\"" + UsuariosDeTeste.SENHA + "\",\"novaSenha\":\"" + NOVA_SENHA + "\"}";
		mvc.perform(a.semCsrf(json(post("/api/auth/senha"), corpo))).andExpect(status().isForbidden());
		mvc.perform(a.em(json(post("/api/auth/senha"), corpo))).andExpect(status().isOk());
		mvc.perform(a.em(get("/api/auth/eu"))).andExpect(status().isOk());
		mvc.perform(b.em(get("/api/auth/eu"))).andExpect(status().isUnauthorized());
	}

	@Test
	void senha_temporaria_definida_pelo_gestor_encerra_sessoes_e_exige_nova_troca() throws Exception {
		String nome = conta(Role.OPERADOR);
		Sessao antiga = SessoesDeTeste.entrarComo(mvc, nome, UsuariosDeTeste.SENHA);
		mvc.perform(entrar(Role.SUPERVISOR).em(json(put("/api/usuarios/" + id(nome) + "/senha-temporaria"),
				"{\"senhaTemporaria\":\"" + SENHA_TEMPORARIA + "\",\"versao\":" + versao(nome) + "}")))
			.andExpect(status().isOk()).andExpect(jsonPath("$.trocaDeSenhaPendente").value(true))
			.andExpect(content().string(not(containsString(SENHA_TEMPORARIA))));
		mvc.perform(antiga.em(get("/api/auth/eu"))).andExpect(status().isUnauthorized());
		mvc.perform(SessoesDeTeste.entrarComo(mvc, nome, SENHA_TEMPORARIA).em(get("/api/auth/eu")))
			.andExpect(jsonPath("$.trocaDeSenhaObrigatoria").value(true));
	}

	// ---- Validações, conflitos e histórico ----

	@Test
	void dados_invalidos_nome_em_uso_e_versao_desatualizada() throws Exception {
		Sessao admin = entrar(Role.ADMIN);
		mvc.perform(admin.em(json(post("/api/usuarios"), "{\"usuario\":\"com espaco\",\"perfil\":\"Chefe\",\"senhaTemporaria\":\"curta\"}")))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.erros[*].campo").value(org.hamcrest.Matchers.containsInAnyOrder("usuario", "perfil", "senhaTemporaria",
					"nomeCompleto", "dataNascimento")));
		String existente = conta(Role.OPERADOR);
		mvc.perform(admin.em(json(post("/api/usuarios"), "{\"usuario\":\" " + existente.toUpperCase() + " \",\"perfil\":\"Operador\",\"senhaTemporaria\":\"" + SENHA_TEMPORARIA
				+ "\",\"nomeCompleto\":\"Pessoa Fictícia\",\"dataNascimento\":\"1990-05-03\"}")))
			.andExpect(status().isConflict()).andExpect(jsonPath("$.detail").value(ServicoDeUsuarios.USUARIO_EM_USO));
		int v = versao(existente);
		mvc.perform(admin.em(json(put("/api/usuarios/" + id(existente) + "/situacao"), "{\"situacao\":\"Inativo\",\"versao\":" + (v + 7) + "}")))
			.andExpect(status().isConflict()).andExpect(jsonPath("$.detail").value(ServicoDeUsuarios.ALTERADO_POR_OUTRA_PESSOA));
		assertThat(versao(existente)).isEqualTo(v);
		mvc.perform(admin.em(get("/api/usuarios/" + Long.MAX_VALUE))).andExpect(status().isNotFound());
	}

	@Test
	void historico_registra_autor_alvo_data_e_acao_sem_senhas() throws Exception {
		Sessao admin = entrar(Role.ADMIN);
		String corpo = mvc.perform(admin.em(json(post("/api/usuarios"), novo("Operador")))).andReturn().getResponse().getContentAsString();
		String nome = JsonPath.read(corpo, "$.usuario");
		String renomeado = nome + ".novo";
		mvc.perform(perfil(admin, nome, "Supervisor")).andExpect(status().isOk());
		mvc.perform(admin.em(json(put("/api/usuarios/" + id(nome)), "{\"usuario\":\"" + renomeado + "\",\"versao\":" + versao(nome) + "}")))
			.andExpect(status().isOk());
		mvc.perform(situacao(admin, renomeado, "Inativo")).andExpect(status().isOk());
		mvc.perform(situacao(admin, renomeado, "Ativo")).andExpect(status().isOk());
		mvc.perform(admin.em(json(put("/api/usuarios/" + id(renomeado) + "/senha-temporaria"),
				"{\"senhaTemporaria\":\"Outra-temporaria-9\",\"versao\":" + versao(renomeado) + "}"))).andExpect(status().isOk());

		mvc.perform(admin.em(get("/api/usuarios/" + id(renomeado) + "/eventos")))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$[*].acao").value(org.hamcrest.Matchers.contains("SENHA_TEMPORARIA", "REATIVACAO", "INATIVACAO",
					"ALTERACAO_DO_USUARIO", "TROCA_DE_PERFIL", "CADASTRO")))
			.andExpect(jsonPath("$[*].autor").value(org.hamcrest.Matchers.everyItem(org.hamcrest.Matchers.is(admin.usuario()))))
			.andExpect(jsonPath("$[4].de").value("Operador")).andExpect(jsonPath("$[4].para").value("Supervisor"))
			.andExpect(jsonPath("$[3].de").value(nome)).andExpect(jsonPath("$[3].para").value(renomeado))
			.andExpect(jsonPath("$[0].ocorridoEm").isNotEmpty())
			.andExpect(content().string(not(containsString("Temporaria"))))
			.andExpect(content().string(not(containsString("bcrypt"))));
		// A sessão do Gerente não alcança o histórico de uma conta Admin.
		mvc.perform(entrar(Role.GERENTE).em(get("/api/usuarios/" + id(admin.usuario()) + "/eventos"))).andExpect(status().isNotFound());
	}

	@Test
	void historico_so_recebe_inclusoes_e_impede_apagar_o_usuario() throws Exception {
		Sessao admin = entrar(Role.ADMIN);
		String alvo = conta(Role.OPERADOR);
		mvc.perform(situacao(admin, alvo, "Inativo")).andExpect(status().isOk());
		long id = id(alvo);
		org.assertj.core.api.Assertions.assertThatThrownBy(() -> jdbc.sql("UPDATE usuario_eventos SET acao = 'REATIVACAO' WHERE usuario_id = :id")
			.param("id", id).update()).hasMessageContaining("histórico de usuários");
		org.assertj.core.api.Assertions.assertThatThrownBy(() -> jdbc.sql("TRUNCATE usuario_eventos").update())
			.hasMessageContaining("histórico de usuários");
		org.assertj.core.api.Assertions.assertThatThrownBy(() -> jdbc.sql("DELETE FROM usuarios WHERE id = :id").param("id", id).update())
			.hasMessageContaining("fk_usuario_eventos_usuario");
	}

	@Test
	void dev_nao_devolve_role_a_conta_que_teve_o_perfil_trocado() {
		String nome = conta(Role.OPERADOR);
		assertThat(usuarios.garantirRoleSeAtiva(nome, Role.ADMIN)).isTrue();
		assertThat(Set.copyOf(usuarios.roles(nome))).containsExactly(Role.OPERADOR);
	}
}
