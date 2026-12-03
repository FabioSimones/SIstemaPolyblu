package polyline.identidade;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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

/**
 * Dados pessoais das contas (TJU3): cadastro com nome completo e nascimento obrigatórios, opcionais vazios, dados
 * inválidos, contas anteriores sem dados, hierarquia, exposição e sessões. Todos os dados são fictícios.
 */
@TesteDeIntegracao
class DadosPessoaisApiTest {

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

	int versaoDaConta(String nome) {
		return jdbc.sql("SELECT versao FROM usuarios WHERE nome_usuario = :n").param("n", nome).query(Integer.class).single();
	}

	int versaoDosDados(String nome) {
		return jdbc.sql("SELECT coalesce((SELECT versao FROM usuario_dados_pessoais WHERE usuario_id = :id), 0)").param("id", id(nome))
			.query(Integer.class).single();
	}

	static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder r, String corpo) {
		return r.contentType(MediaType.APPLICATION_JSON).content(corpo);
	}

	static String unico() {
		return "d-" + UUID.randomUUID().toString().substring(0, 8);
	}

	static String cadastro(String usuario, String perfil, String extras) {
		return "{\"usuario\":\"" + usuario + "\",\"perfil\":\"" + perfil + "\",\"senhaTemporaria\":\"" + UsuariosApiTest.SENHA_TEMPORARIA + "\""
				+ (extras.isEmpty() ? "" : "," + extras) + "}";
	}

	MockHttpServletRequestBuilder dados(Sessao s, String alvo, String campos) {
		return s.em(json(put("/api/usuarios/" + id(alvo) + "/dados-pessoais"), "{" + campos + ",\"versao\":" + versaoDosDados(alvo) + "}"));
	}

	@Test
	void cadastro_grava_os_dados_normalizados_e_a_lista_nao_mostra_nascimento_nem_contatos() throws Exception {
		Sessao supervisor = entrar(Role.SUPERVISOR);
		String nome = unico();
		mvc.perform(supervisor.em(json(post("/api/usuarios"), cadastro(nome, "Ajudante de operador", """
				"nomeCompleto":"  Joana Exemplo da Silva ","dataNascimento":"1992-11-07","apelido":" Jô ",
				"email":" Joana.Exemplo@Exemplo.COM.br ","telefone":"(11) 91234-5678\""""))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.nomeCompleto").value("Joana Exemplo da Silva"))
			.andExpect(jsonPath("$.perfis[0]").value("Ajudante de operador"))
			.andExpect(jsonPath("$.dadosPessoais.nomeCompleto").value("Joana Exemplo da Silva"))
			.andExpect(jsonPath("$.dadosPessoais.apelido").value("Jô"))
			.andExpect(jsonPath("$.dadosPessoais.dataNascimento").value("1992-11-07"))
			.andExpect(jsonPath("$.dadosPessoais.email").value("joana.exemplo@exemplo.com.br"))
			.andExpect(jsonPath("$.dadosPessoais.telefone").value("11912345678"))
			.andExpect(jsonPath("$.dadosPessoais.versao").value(1));

		mvc.perform(supervisor.em(get("/api/usuarios/" + id(nome))))
			.andExpect(jsonPath("$.dadosPessoais.dataNascimento").value("1992-11-07"));
		// A lista é para navegar entre as contas: nome completo sim; nascimento e contatos não.
		mvc.perform(supervisor.em(get("/api/usuarios")))
			.andExpect(jsonPath("$[*].nomeCompleto", hasItem("Joana Exemplo da Silva")))
			.andExpect(content().string(not(containsString("1992-11-07"))))
			.andExpect(content().string(not(containsString("exemplo.com.br"))))
			.andExpect(content().string(not(containsString("11912345678"))))
			.andExpect(content().string(not(containsString("dadosPessoais"))));
	}

	@Test
	void cadastro_exige_nome_completo_e_nascimento_e_aceita_opcionais_vazios() throws Exception {
		Sessao admin = entrar(Role.ADMIN);
		mvc.perform(admin.em(json(post("/api/usuarios"), cadastro(unico(), "Operador", "\"nomeCompleto\":\"   \",\"apelido\":\"\""))))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.erros[*].campo").value(containsInAnyOrder("nomeCompleto", "dataNascimento")))
			.andExpect(jsonPath("$.erros[?(@.campo=='nomeCompleto')].mensagem").value(hasItem(ServicoDeUsuarios.INFORME_O_NOME_COMPLETO)))
			.andExpect(jsonPath("$.erros[?(@.campo=='dataNascimento')].mensagem").value(hasItem(ServicoDeUsuarios.INFORME_O_NASCIMENTO)));

		String nome = unico();
		mvc.perform(admin.em(json(post("/api/usuarios"), cadastro(nome, "Operador",
				"\"nomeCompleto\":\"Carlos Fictício\",\"dataNascimento\":\"1985-01-31\",\"apelido\":\" \",\"email\":\"\",\"telefone\":\"  \""))))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.dadosPessoais.apelido").value(nullValue()))
			.andExpect(jsonPath("$.dadosPessoais.email").value(nullValue()))
			.andExpect(jsonPath("$.dadosPessoais.telefone").value(nullValue()));
		assertThat(jdbc.sql("SELECT count(*) FROM usuario_dados_pessoais WHERE usuario_id = :id AND apelido IS NULL AND email IS NULL AND telefone IS NULL")
			.param("id", id(nome)).query(Integer.class).single()).isEqualTo(1);
	}

	@ParameterizedTest(name = "{0} = {1}")
	@CsvSource(delimiter = '|', value = {
			"dataNascimento | 2999-01-01 | " + ServicoDeUsuarios.NASCIMENTO_FUTURO,
			"dataNascimento | 1899-12-31 | " + ServicoDeUsuarios.NASCIMENTO_INVALIDO,
			"dataNascimento | 03/05/1990 | " + ServicoDeUsuarios.NASCIMENTO_INVALIDO,
			"dataNascimento | 1990-02-30 | " + ServicoDeUsuarios.NASCIMENTO_INVALIDO,
			"email | maria@exemplo | " + ServicoDeUsuarios.EMAIL_INVALIDO,
			"email | maria souza@exemplo.com | " + ServicoDeUsuarios.EMAIL_INVALIDO,
			"email | maria@@exemplo.com | " + ServicoDeUsuarios.EMAIL_INVALIDO,
			"email | máriá@exemplo.com | " + ServicoDeUsuarios.EMAIL_INVALIDO,
			"telefone | 91234-5678 | " + ServicoDeUsuarios.TELEFONE_INVALIDO,
			"telefone | (11) 9123A-5678 | " + ServicoDeUsuarios.TELEFONE_INVALIDO,
			"apelido | 123456789012345678901234567890123456789012345678901 | " + ServicoDeUsuarios.APELIDO_LONGO })
	void dados_invalidos_sao_recusados_no_campo_sem_gravar(String campo, String valor, String mensagem) throws Exception {
		String nome = unico();
		String corpo = "\"nomeCompleto\":\"Pessoa Fictícia\",\"dataNascimento\":\"1990-05-03\",\"" + campo + "\":\"" + valor + "\"";
		mvc.perform(entrar(Role.ADMIN).em(json(post("/api/usuarios"), cadastro(nome, "Operador", corpo))))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.erros[0].campo").value(campo))
			.andExpect(jsonPath("$.erros[0].mensagem").value(mensagem));
		assertThat(jdbc.sql("SELECT count(*) FROM usuarios WHERE nome_usuario = :n").param("n", nome).query(Integer.class).single()).isZero();
	}

	@Test
	void nome_completo_longo_ou_com_caractere_invisivel_e_recusado() throws Exception {
		Sessao admin = entrar(Role.ADMIN);
		mvc.perform(admin.em(json(post("/api/usuarios"), cadastro(unico(), "Operador",
				"\"nomeCompleto\":\"" + "a".repeat(151) + "\",\"dataNascimento\":\"1990-05-03\""))))
			.andExpect(status().isBadRequest()).andExpect(jsonPath("$.erros[0].mensagem").value(ServicoDeUsuarios.NOME_COMPLETO_LONGO));
		mvc.perform(admin.em(json(post("/api/usuarios"), cadastro(unico(), "Operador",
				"\"nomeCompleto\":\"Maria\\tSouza\",\"dataNascimento\":\"1990-05-03\""))))
			.andExpect(status().isBadRequest()).andExpect(jsonPath("$.erros[0].mensagem").value(ServicoDeUsuarios.SEM_CARACTERES_INVISIVEIS));
		// Caracteres de formato (largura zero, inversão bidirecional, BOM) e separador de linha também são recusados.
		for (String invisivel : java.util.List.of("\\u200B", "\\u202E", "\\uFEFF", "\\u2028")) {
			mvc.perform(admin.em(json(post("/api/usuarios"), cadastro(unico(), "Operador",
					"\"nomeCompleto\":\"Maria Souza\",\"apelido\":\"Ma" + invisivel + "ri\",\"dataNascimento\":\"1990-05-03\""))))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.erros[0].campo").value("apelido"))
				.andExpect(jsonPath("$.erros[0].mensagem").value(ServicoDeUsuarios.SEM_CARACTERES_INVISIVEIS));
		}
	}

	@Test
	void conta_anterior_sem_dados_continua_administravel_e_pode_receber_so_o_telefone() throws Exception {
		String antiga = UsuariosDeTeste.criar(usuarios, codificador, Role.OPERADOR); // como as contas anteriores à V7
		Sessao admin = entrar(Role.ADMIN);
		mvc.perform(admin.em(get("/api/usuarios/" + id(antiga))))
			.andExpect(jsonPath("$.nomeCompleto").value(nullValue()))
			.andExpect(jsonPath("$.dadosPessoais.nomeCompleto").value(nullValue()))
			.andExpect(jsonPath("$.dadosPessoais.dataNascimento").value(nullValue()))
			.andExpect(jsonPath("$.dadosPessoais.versao").value(0));

		// Nada disso depende dos dados pessoais.
		for (String situacao : new String[] { "Inativo", "Ativo" }) {
			mvc.perform(admin.em(json(put("/api/usuarios/" + id(antiga) + "/situacao"),
					"{\"situacao\":\"" + situacao + "\",\"versao\":" + versaoDaConta(antiga) + "}"))).andExpect(status().isOk());
		}
		mvc.perform(admin.em(json(put("/api/usuarios/" + id(antiga) + "/perfil"), "{\"perfil\":\"Ajudante de operador\",\"versao\":" + versaoDaConta(antiga) + "}")))
			.andExpect(status().isOk());

		// Só o telefone: aceito, sem inventar nome nem nascimento.
		mvc.perform(dados(admin, antiga, "\"telefone\":\"11 3456-7890\"")).andExpect(status().isOk())
			.andExpect(jsonPath("$.dadosPessoais.telefone").value("1134567890"))
			.andExpect(jsonPath("$.dadosPessoais.nomeCompleto").value(nullValue()))
			.andExpect(jsonPath("$.dadosPessoais.versao").value(1));
	}

	@Test
	void alterar_contatos_e_apelido_nao_encerra_as_sessoes_e_o_historico_nao_guarda_os_valores() throws Exception {
		Sessao admin = entrar(Role.ADMIN);
		String nome = JsonPath.read(mvc.perform(admin.em(json(post("/api/usuarios"), UsuariosApiTest.novo("Operador")))).andReturn().getResponse()
			.getContentAsString(), "$.usuario");
		// A pessoa troca a senha temporária e fica conectada.
		Sessao conectada = SessoesDeTeste.entrarComo(mvc, nome, UsuariosApiTest.SENHA_TEMPORARIA);
		mvc.perform(conectada.em(json(post("/api/auth/senha"),
				"{\"senhaAtual\":\"" + UsuariosApiTest.SENHA_TEMPORARIA + "\",\"novaSenha\":\"" + UsuariosApiTest.NOVA_SENHA + "\"}")))
			.andExpect(status().isOk());
		int versaoDaConta = versaoDaConta(nome);

		Sessao supervisor = entrar(Role.SUPERVISOR);
		mvc.perform(dados(supervisor, nome, """
				"nomeCompleto":"Pessoa Fictícia de Teste","dataNascimento":"1990-05-03","apelido":"Fifi","email":"fifi@exemplo.com.br",
				"telefone":"(21) 99876-5432\""""))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.dadosPessoais.apelido").value("Fifi"))
			.andExpect(jsonPath("$.dadosPessoais.versao").value(2))
			.andExpect(jsonPath("$.versao").value(versaoDaConta));

		assertThat(versaoDaConta(nome)).isEqualTo(versaoDaConta);
		mvc.perform(conectada.em(get("/api/auth/eu"))).andExpect(status().isOk())
			// A navegação não recebe dados pessoais.
			.andExpect(content().string(not(containsString("1990-05-03"))))
			.andExpect(content().string(not(containsString("fifi@exemplo.com.br"))))
			.andExpect(content().string(not(containsString("21998765432"))))
			.andExpect(content().string(not(containsString("Pessoa Fictícia"))));
		mvc.perform(conectada.em(get("/api/perfis"))).andExpect(status().isOk())
			.andExpect(content().string(not(containsString("1990-05-03"))));

		mvc.perform(supervisor.em(get("/api/usuarios/" + id(nome) + "/eventos")))
			.andExpect(jsonPath("$[0].acao").value("ALTERACAO_DOS_DADOS_PESSOAIS"))
			.andExpect(jsonPath("$[0].de").value(nullValue()))
			.andExpect(jsonPath("$[0].para").value("apelido,email,telefone"))
			.andExpect(content().string(not(containsString("Fifi"))))
			.andExpect(content().string(not(containsString("21998765432"))));
	}

	@Test
	void nome_e_nascimento_informados_nao_podem_ser_apagados_e_versao_desatualizada_e_recusada() throws Exception {
		Sessao admin = entrar(Role.ADMIN);
		String nome = JsonPath.read(mvc.perform(admin.em(json(post("/api/usuarios"), UsuariosApiTest.novo("Operador")))).andReturn().getResponse()
			.getContentAsString(), "$.usuario");
		mvc.perform(dados(admin, nome, "\"nomeCompleto\":\"\",\"dataNascimento\":\"\""))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.erros[*].campo").value(containsInAnyOrder("nomeCompleto", "dataNascimento")));

		int atual = versaoDosDados(nome);
		mvc.perform(admin.em(json(put("/api/usuarios/" + id(nome) + "/dados-pessoais"),
				"{\"nomeCompleto\":\"Outro Nome\",\"dataNascimento\":\"1990-05-03\",\"versao\":" + (atual + 3) + "}")))
			.andExpect(status().isConflict()).andExpect(jsonPath("$.detail").value(ServicoDeUsuarios.ALTERADO_POR_OUTRA_PESSOA));
		mvc.perform(admin.em(json(put("/api/usuarios/" + id(nome) + "/dados-pessoais"), "{\"nomeCompleto\":\"Outro Nome\",\"dataNascimento\":\"1990-05-03\"}")))
			.andExpect(status().isBadRequest()).andExpect(jsonPath("$.erros[0].campo").value("versao"));
		assertThat(versaoDosDados(nome)).isEqualTo(atual);
	}

	@Test
	void dados_pessoais_seguem_a_hierarquia_e_exigem_csrf() throws Exception {
		Sessao supervisor = entrar(Role.SUPERVISOR);
		String gerente = UsuariosDeTeste.criar(usuarios, codificador, Role.GERENTE);
		mvc.perform(supervisor.em(get("/api/usuarios/" + id(gerente)))).andExpect(status().isNotFound());
		mvc.perform(dados(supervisor, gerente, "\"telefone\":\"11912345678\"")).andExpect(status().isNotFound());
		// A própria conta não é alterada por esta tela.
		mvc.perform(dados(supervisor, supervisor.usuario(), "\"telefone\":\"11912345678\"")).andExpect(status().isForbidden())
			.andExpect(jsonPath("$.detail").value(ServicoDeUsuarios.PROPRIA_CONTA));
		// Operador não administra contas.
		String ajudante = UsuariosDeTeste.criar(usuarios, codificador, Role.AJUDANTE);
		mvc.perform(dados(entrar(Role.OPERADOR), ajudante, "\"telefone\":\"11912345678\"")).andExpect(status().isForbidden());
		// Sem CSRF: recusado sem gravar.
		mvc.perform(supervisor.semCsrf(json(put("/api/usuarios/" + id(ajudante) + "/dados-pessoais"), "{\"telefone\":\"11912345678\",\"versao\":0}")))
			.andExpect(status().isForbidden());
		assertThat(versaoDosDados(ajudante)).isZero();
		assertThat(versaoDosDados(gerente)).isZero();
		// O Supervisor alcança o Ajudante.
		mvc.perform(dados(supervisor, ajudante, "\"telefone\":\"11912345678\"")).andExpect(status().isOk());
	}

	@Test
	void o_banco_recusa_dados_fora_da_forma_mesmo_inseridos_por_fora() {
		long id = id(UsuariosDeTeste.criar(usuarios, codificador, Role.OPERADOR));
		jdbc.sql("INSERT INTO usuario_dados_pessoais (usuario_id) VALUES (:id)").param("id", id).update();
		for (String atribuicao : new String[] { "nome_completo = ''", "apelido = ' Jô'", "email = 'Maria@Exemplo.com'", "email = 'a@b'",
				"email = 'a@@b.com'", "email = 'a b@c.com'", "telefone = '(11) 1234-5678'", "data_nascimento = DATE '1899-01-01'", "versao = 0" }) {
			assertThatThrownBy(() -> jdbc.sql("UPDATE usuario_dados_pessoais SET " + atribuicao + " WHERE usuario_id = :id").param("id", id).update())
				.as(atribuicao).hasMessageContaining("ck_usuario_dados_pessoais_");
		}
		// O histórico da alteração dos dados pessoais só aceita nomes de campos, nunca valores.
		for (String para : new String[] { "11912345678", "telefone,Fifi", "" }) {
			assertThatThrownBy(() -> jdbc.sql("INSERT INTO usuario_eventos (autor_id, usuario_id, acao, para) VALUES (:id, :id, 'ALTERACAO_DOS_DADOS_PESSOAIS', :para)")
				.param("id", id).param("para", para).update()).as(para).hasMessageContaining("ck_usuario_eventos_detalhe");
		}
		assertThatThrownBy(() -> jdbc.sql("INSERT INTO usuario_eventos (autor_id, usuario_id, acao) VALUES (:id, :id, 'ALTERACAO_DOS_DADOS_PESSOAIS')")
			.param("id", id).update()).hasMessageContaining("ck_usuario_eventos_detalhe");
	}
}
