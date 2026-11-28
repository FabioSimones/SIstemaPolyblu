package polyline.saude;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import polyline.TesteDeIntegracao;

@TesteDeIntegracao
class SaudeApiTest {

	@Autowired
	MockMvc mvc;

	@Test
	void saude_responde_ok_com_banco_disponivel_sem_autenticacao_e_sem_criar_sessao() throws Exception {
		MvcResult resultado = mvc.perform(get("/api/saude"))
			.andExpect(status().isOk())
			.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
			.andExpect(jsonPath("$.status").value("ok"))
			.andExpect(jsonPath("$.banco").value("ok"))
			.andReturn();
		// O cookie XSRF-TOKEN pode vir (é o token CSRF, não uma sessão); sessão não é criada.
		assertThat(resultado.getRequest().getSession(false)).isNull();
	}
}
