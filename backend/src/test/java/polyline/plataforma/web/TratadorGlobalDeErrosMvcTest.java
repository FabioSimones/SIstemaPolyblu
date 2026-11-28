package polyline.plataforma.web;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * O tratador pela pilha do Spring MVC, com um controller só de teste. A segurança fica de fora de propósito:
 * na aplicação real ela barra essas rotas antes de chegarem ao MVC.
 */
class TratadorGlobalDeErrosMvcTest {

	@RestController
	static class ControllerQueFalha {

		@GetMapping("/teste/erro")
		String erro() {
			throw new IllegalStateException("detalhe interno: senha=abc");
		}

		@GetMapping("/teste/negado")
		String negado() {
			throw new AccessDeniedException("negado dentro do controller");
		}
	}

	private final MockMvc mvc = MockMvcBuilders.standaloneSetup(new ControllerQueFalha())
		.setControllerAdvice(new TratadorGlobalDeErros())
		.build();

	@Test
	void excecao_inesperada_vira_500_em_problem_details_sem_detalhes_internos() throws Exception {
		mvc.perform(get("/teste/erro"))
			.andExpect(status().isInternalServerError())
			.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
			.andExpect(jsonPath("$.title").value("Erro interno"))
			.andExpect(jsonPath("$.detail").value(TratadorGlobalDeErros.DETALHE_ERRO_INESPERADO))
			.andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("senha"))));
	}

	@Test
	void negacao_do_spring_security_nao_vira_500_e_volta_para_o_filtro_de_seguranca() {
		// Sem o filtro de segurança no MockMvc isolado, a exceção sai do DispatcherServlet sem ser convertida em 500.
		assertThatThrownBy(() -> mvc.perform(get("/teste/negado")))
			.hasRootCauseInstanceOf(AccessDeniedException.class);
	}

}
