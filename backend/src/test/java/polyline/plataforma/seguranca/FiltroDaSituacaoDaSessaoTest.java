package polyline.plataforma.seguranca;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

/** O filtro sozinho: sessão inválida é encerrada; falha ao conferir responde 503 sem deixar a requisição passar. */
class FiltroDaSituacaoDaSessaoTest {

	final MockHttpServletRequest requisicao = new MockHttpServletRequest("GET", "/api/perfis");
	final MockHttpServletResponse resposta = new MockHttpServletResponse();
	final MockFilterChain cadeia = new MockFilterChain();
	final MockHttpSession sessao = new MockHttpSession();

	@AfterEach
	void limpar() {
		SecurityContextHolder.clearContext();
	}

	void autenticado() {
		requisicao.setSession(sessao);
		SecurityContextHolder.getContext().setAuthentication(UsernamePasswordAuthenticationToken.authenticated("u", null, List.of()));
	}

	@Test
	void sessao_valida_segue() throws Exception {
		autenticado();
		new FiltroDaSituacaoDaSessao(a -> true, "{}").doFilter(requisicao, resposta, cadeia);
		assertThat(cadeia.getRequest()).isNotNull();
		assertThat(sessao.isInvalid()).isFalse();
		assertThat(SecurityContextHolder.getContext().getAuthentication()).isNotNull();
	}

	@Test
	void sessao_invalida_e_encerrada_e_a_requisicao_segue_anonima() throws Exception {
		autenticado();
		new FiltroDaSituacaoDaSessao(a -> false, "{}").doFilter(requisicao, resposta, cadeia);
		assertThat(cadeia.getRequest()).isNotNull();
		assertThat(sessao.isInvalid()).isTrue();
		assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
	}

	@Test
	void sem_autenticacao_nao_consulta_nem_cria_sessao() throws Exception {
		new FiltroDaSituacaoDaSessao(a -> { throw new AssertionError("não deveria consultar"); }, "{}").doFilter(requisicao, resposta, cadeia);
		assertThat(cadeia.getRequest()).isNotNull();
		assertThat(requisicao.getSession(false)).isNull();
	}

	@Test
	void banco_fora_do_ar_responde_503_sem_seguir() throws Exception {
		autenticado();
		new FiltroDaSituacaoDaSessao(a -> { throw new DataAccessResourceFailureException("fora"); }, "{\"status\":503}")
			.doFilter(requisicao, resposta, cadeia);
		assertThat(resposta.getStatus()).isEqualTo(503);
		assertThat(resposta.getContentAsString()).isEqualTo("{\"status\":503}");
		assertThat(cadeia.getRequest()).isNull();
	}
}
