package polyline.mural.api;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import polyline.identidade.Politicas;
import polyline.plataforma.seguranca.RegrasDeAcesso;

@Configuration(proxyBeanMethods = false)
class RegrasDeAcessoDoMural {

	/**
	 * Mural: as cinco roles (a sessão com troca de senha pendente não tem roles: 403). Imagem de informativo: as cinco
	 * roles na rota; quem não gerencia informativos só vê a de um informativo vigente (decidido no serviço, 404 nos
	 * demais). Administração dos informativos: Admin e Gerente.
	 */
	@Bean
	RegrasDeAcesso regrasDoMural() {
		return regras -> regras
			.requestMatchers(HttpMethod.GET, "/api/mural/aniversariantes", "/api/mural/informativos", "/api/informativos/imagens/*")
			.access(Politicas.acessarMural())
			.requestMatchers(HttpMethod.POST, "/api/mural/aniversariantes/apresentacao").access(Politicas.acessarMural())
			.requestMatchers(HttpMethod.GET, "/api/informativos", "/api/informativos/*").access(Politicas.gerenciarInformativos())
			.requestMatchers(HttpMethod.POST, "/api/informativos", "/api/informativos/*/imagem").access(Politicas.gerenciarInformativos())
			.requestMatchers(HttpMethod.PUT, "/api/informativos/*", "/api/informativos/*/publicacao").access(Politicas.gerenciarInformativos())
			.requestMatchers(HttpMethod.DELETE, "/api/informativos/*/imagem").access(Politicas.gerenciarInformativos());
	}
}
