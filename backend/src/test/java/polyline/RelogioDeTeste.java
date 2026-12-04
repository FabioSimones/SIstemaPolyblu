package polyline;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/** Relógio ajustável no fuso da empresa, que substitui o relógio da aplicação nos testes que o importam. */
public class RelogioDeTeste extends Clock {

	public static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");

	private volatile Instant agora = Instant.now();

	/** Data e hora locais da empresa. */
	public void em(LocalDateTime local) {
		agora = local.atZone(FUSO).toInstant();
	}

	public void em(Instant instante) {
		agora = instante;
	}

	@Override
	public ZoneId getZone() {
		return FUSO;
	}

	@Override
	public Clock withZone(ZoneId zona) {
		return Clock.fixed(agora, zona);
	}

	@Override
	public Instant instant() {
		return agora;
	}

	@TestConfiguration(proxyBeanMethods = false)
	public static class Configuracao {

		@Bean
		@Primary
		RelogioDeTeste relogioDeTeste() {
			return new RelogioDeTeste();
		}
	}
}
