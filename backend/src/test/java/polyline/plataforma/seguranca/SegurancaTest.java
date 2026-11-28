package polyline.plataforma.seguranca;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.head;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import polyline.TesteDeIntegracao;

/** Fora do perfil "dev": tudo que não foi liberado explicitamente é negado. */
@TesteDeIntegracao
class SegurancaTest {

	@Autowired
	MockMvc mvc;

	@ParameterizedTest
	@ValueSource(strings = { "/api/perfis", "/api/qualquer-rota-futura", "/", "/v3/api-docs", "/swagger-ui/index.html", "/swagger-ui.html" })
	void rotas_nao_liberadas_respondem_401_em_problem_details_sem_criar_sessao(String rota) throws Exception {
		MvcResult resultado = mvc.perform(get(rota))
			.andExpect(status().isUnauthorized())
			.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
			.andExpect(jsonPath("$.status").value(401))
			.andExpect(jsonPath("$.title").value("Não autenticado"))
			.andReturn();
		assertThat(resultado.getRequest().getSession(false)).isNull();
	}

	@Test
	void saude_tambem_atende_head_sem_autenticacao() throws Exception {
		mvc.perform(head("/api/saude")).andExpect(status().isOk());
	}

	@Test
	void alteracao_sem_token_csrf_responde_403_em_problem_details() throws Exception {
		mvc.perform(post("/api/saude"))
			.andExpect(status().isForbidden())
			.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
			.andExpect(jsonPath("$.status").value(403))
			.andExpect(jsonPath("$.title").value("Token CSRF ausente ou inválido"));
	}
}
