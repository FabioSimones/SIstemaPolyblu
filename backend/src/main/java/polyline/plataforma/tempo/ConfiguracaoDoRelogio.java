package polyline.plataforma.tempo;

import java.time.Clock;
import java.time.ZoneId;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Relógio da empresa: {@code LocalDate.now(relogio)} é a data no fuso da empresa ({@code polyline.fuso-da-empresa},
 * padrão America/Sao_Paulo). Os testes substituem o bean por um relógio fixo ou ajustável.
 */
@Configuration(proxyBeanMethods = false)
class ConfiguracaoDoRelogio {

	@Bean
	Clock relogioDaEmpresa(@Value("${polyline.fuso-da-empresa:America/Sao_Paulo}") String fuso) {
		return Clock.system(ZoneId.of(fuso));
	}
}
