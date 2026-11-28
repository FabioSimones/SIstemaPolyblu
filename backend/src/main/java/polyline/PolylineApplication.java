package polyline;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Sistema Polyline: monólito modular. Cada pacote direto abaixo de {@code polyline} é um módulo
 * (por exemplo, {@code saude}); {@code plataforma} reúne a infraestrutura transversal (erros,
 * segurança, documentação da API). As fronteiras são verificadas por teste (Spring Modulith).
 */
@SpringBootApplication
public class PolylineApplication {

	public static void main(String[] args) {
		SpringApplication.run(PolylineApplication.class, args);
	}
}
