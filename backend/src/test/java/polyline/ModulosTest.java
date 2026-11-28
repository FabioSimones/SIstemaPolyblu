package polyline;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;

/** Fronteiras do monólito modular: um módulo só usa o que outro expõe no pacote raiz. */
class ModulosTest {

	@Test
	void fronteiras_entre_modulos_sao_respeitadas() {
		ApplicationModules.of(PolylineApplication.class).verify();
	}
}
