package polyline.plataforma.seguranca;

import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AuthorizeHttpRequestsConfigurer;

/**
 * Regras de acesso publicadas por cada módulo (um bean por módulo). A cadeia de segurança aplica todas e termina
 * com {@code anyRequest().denyAll()}: rota que nenhum módulo liberou continua negada.
 *
 * <p>As regras devem citar rotas e métodos explícitos; nunca {@code anyRequest()}.
 */
@FunctionalInterface
public interface RegrasDeAcesso {

	void aplicar(AuthorizeHttpRequestsConfigurer<HttpSecurity>.AuthorizationManagerRequestMatcherRegistry regras);
}
