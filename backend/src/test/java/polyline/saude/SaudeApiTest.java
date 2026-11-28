package polyline.saude;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import polyline.TesteDeIntegracao;

@TesteDeIntegracao
class SaudeApiTest {

	@Autowired
	MockMvc mvc;

	@Test
	void saude_responde_ok_com_banco_disponivel_sem_autenticacao_e_sem_criar_sessao() throws Exception {
		mvc.perform(get("/api/saude"))
			.andExpect(status().isOk())
			.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
			.andExpect(jsonPath("$.status").value("ok"))
			.andExpect(jsonPath("$.banco").value("ok"))
			.andExpect(header().doesNotExist("Set-Cookie"));
	}
}
