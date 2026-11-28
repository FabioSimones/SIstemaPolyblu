package polyline.identidade;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.web.server.autoconfigure.ServerProperties;
import polyline.TesteDeIntegracao;

/** Fora do perfil dev, o cookie de sessão é Secure, HttpOnly e SameSite=Strict, com expiração explícita. */
@TesteDeIntegracao
class ConfiguracaoDeSessaoTest {

	@Autowired
	ServerProperties servidor;

	@Test
	void cookie_de_sessao_seguro_fora_do_dev() {
		var sessao = servidor.getServlet().getSession();
		assertThat(sessao.getCookie().getName()).isEqualTo("POLYLINE_SESSAO");
		assertThat(sessao.getCookie().getSecure()).isTrue();
		assertThat(sessao.getCookie().getHttpOnly()).isTrue();
		assertThat(sessao.getCookie().getSameSite()).hasToString("STRICT");
		assertThat(sessao.getTimeout()).isEqualTo(Duration.ofMinutes(30));
	}
}
