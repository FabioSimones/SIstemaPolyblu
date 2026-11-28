package polyline.plataforma.openapi;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
@TestPropertySource(properties = "POLYLINE_JAVA_DB_PASSWORD=nao-usada-nos-testes")
class DocumentacaoDevTest {

	@Autowired
	MockMvc mvc;

	@Test
	void descricao_openapi_lista_a_saude_e_nada_fora_de_api() throws Exception {
		mvc.perform(get("/v3/api-docs"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.info.title").value("Sistema Polyline — API"))
			.andExpect(jsonPath("$.paths['/api/saude'].get").exists())
			.andExpect(jsonPath("$.paths.length()").value(1));
	}

	@Test
	void swagger_ui_esta_disponivel() throws Exception {
		mvc.perform(get("/swagger-ui/index.html")).andExpect(status().isOk());
		mvc.perform(get("/swagger-ui.html")).andExpect(status().is3xxRedirection());
	}
}
