package polyline.plataforma.openapi;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import polyline.TesteDeIntegracao;

/**
 * No perfil "dev" a documentação interativa fica disponível. O banco continua sendo o do Testcontainers:
 * a senha abaixo só satisfaz o placeholder do application-dev.yaml e não é usada.
 */
@TesteDeIntegracao
@ActiveProfiles({ "teste", "dev" })
// Contas fictícias desligadas: o application-dev.yaml importa ../infra/.env, que pode habilitá-las.
@TestPropertySource(properties = { "POLYLINE_JAVA_DB_PASSWORD=nao-usada-nos-testes", "polyline.contas-dev.habilitadas=false" })
class DocumentacaoDevTest {

	@Autowired
	MockMvc mvc;

	@Test
	void descricao_openapi_lista_saude_autenticacao_perfis_e_usuarios_e_nada_mais() throws Exception {
		mvc.perform(get("/v3/api-docs"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.info.title").value("Sistema Polyline — API"))
			.andExpect(jsonPath("$.paths['/api/saude'].get").exists())
			.andExpect(jsonPath("$.paths['/api/auth/csrf'].get").exists())
			.andExpect(jsonPath("$.paths['/api/auth/login'].post").exists())
			.andExpect(jsonPath("$.paths['/api/auth/eu'].get").exists())
			.andExpect(jsonPath("$.paths['/api/auth/logout'].post").exists())
			.andExpect(jsonPath("$.paths['/api/auth/senha'].post").exists())
			.andExpect(jsonPath("$.paths['/api/perfis'].get").exists())
			.andExpect(jsonPath("$.paths['/api/perfis'].post").exists())
			.andExpect(jsonPath("$.paths['/api/perfis/{id}'].get").exists())
			.andExpect(jsonPath("$.paths['/api/perfis/{id}'].put").exists())
			.andExpect(jsonPath("$.paths['/api/perfis/{id}/status'].put").exists())
			.andExpect(jsonPath("$.paths['/api/perfis/{id}/lados'].post").exists())
			.andExpect(jsonPath("$.paths['/api/perfis/{id}/lados/{ladoId}'].put").exists())
			// Sem exclusão de perfil nem de lado (fora do escopo).
			.andExpect(jsonPath("$.paths['/api/perfis/{id}'].delete").doesNotExist())
			.andExpect(jsonPath("$.paths['/api/usuarios'].get").exists())
			.andExpect(jsonPath("$.paths['/api/usuarios'].post").exists())
			.andExpect(jsonPath("$.paths['/api/usuarios/perfis-atribuiveis'].get").exists())
			.andExpect(jsonPath("$.paths['/api/usuarios/{id}'].get").exists())
			.andExpect(jsonPath("$.paths['/api/usuarios/{id}'].put").exists())
			.andExpect(jsonPath("$.paths['/api/usuarios/{id}/eventos'].get").exists())
			.andExpect(jsonPath("$.paths['/api/usuarios/{id}/perfil'].put").exists())
			.andExpect(jsonPath("$.paths['/api/usuarios/{id}/situacao'].put").exists())
			.andExpect(jsonPath("$.paths['/api/usuarios/{id}/senha-temporaria'].put").exists())
			.andExpect(jsonPath("$.paths['/api/usuarios/{id}/dados-pessoais'].put").exists())
			// Sem exclusão física de usuários (decisão do Fábio, 2026-12-01).
			.andExpect(jsonPath("$.paths['/api/usuarios/{id}'].delete").doesNotExist())
			// Imagem da própria conta (sem id de conta na rota), mural e informativos (2026-12-03).
			.andExpect(jsonPath("$.paths['/api/conta/imagem/avatar'].put").exists())
			.andExpect(jsonPath("$.paths['/api/conta/imagem/foto'].post").exists())
			.andExpect(jsonPath("$.paths['/api/conta/imagem'].delete").exists())
			.andExpect(jsonPath("$.paths['/api/fotos/{chave}'].get").exists())
			.andExpect(jsonPath("$.paths['/api/mural/aniversariantes'].get").exists())
			.andExpect(jsonPath("$.paths['/api/mural/aniversariantes/apresentacao']").doesNotExist()) // apresentação diária retirada (2026-12-04)
			.andExpect(jsonPath("$.paths['/api/mural/informativos'].get").exists())
			.andExpect(jsonPath("$.paths['/api/informativos'].get").exists())
			.andExpect(jsonPath("$.paths['/api/informativos'].post").exists())
			.andExpect(jsonPath("$.paths['/api/informativos/{id}'].get").exists())
			.andExpect(jsonPath("$.paths['/api/informativos/{id}'].put").exists())
			.andExpect(jsonPath("$.paths['/api/informativos/{id}/publicacao'].put").exists())
			.andExpect(jsonPath("$.paths['/api/informativos/{id}/imagem'].post").exists())
			.andExpect(jsonPath("$.paths['/api/informativos/{id}/imagem'].delete").exists())
			.andExpect(jsonPath("$.paths['/api/informativos/imagens/{chave}'].get").exists())
			// Sem exclusão de informativo (proposta M-12).
			.andExpect(jsonPath("$.paths['/api/informativos/{id}'].delete").doesNotExist())
			.andExpect(jsonPath("$.paths.length()").value(30));
	}

	@Test
	void swagger_envia_o_token_csrf_lido_do_cookie() throws Exception {
		// O springdoc injeta no Swagger UI um interceptador que lê o cookie XSRF-TOKEN e envia o cabeçalho X-XSRF-TOKEN:
		// a proteção CSRF continua ativa nas chamadas feitas pelo Swagger.
		mvc.perform(get("/swagger-ui/swagger-initializer.js"))
			.andExpect(status().isOk())
			.andExpect(content().string(containsString("requestInterceptor")))
			.andExpect(content().string(containsString("XSRF-TOKEN")))
			.andExpect(content().string(containsString("X-XSRF-TOKEN")));
	}

	@Test
	void no_perfil_dev_a_protecao_csrf_continua_ativa() throws Exception {
		// O Swagger não desliga a proteção: sem o cabeçalho X-XSRF-TOKEN, o login é recusado também no dev.
		mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/auth/login")
				.contentType("application/json").content("{\"usuario\":\"admin\",\"senha\":\"qualquer\"}"))
			.andExpect(status().isForbidden())
			.andExpect(jsonPath("$.title").value("Token CSRF ausente ou inválido"));
	}

	@Test
	void swagger_ui_esta_disponivel() throws Exception {
		mvc.perform(get("/swagger-ui/index.html")).andExpect(status().isOk());
		mvc.perform(get("/swagger-ui.html")).andExpect(status().is3xxRedirection());
	}
}
