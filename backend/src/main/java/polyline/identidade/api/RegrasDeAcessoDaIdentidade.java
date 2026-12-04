package polyline.identidade.api;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import polyline.identidade.Politicas;
import polyline.plataforma.seguranca.RegrasDeAcesso;

@Configuration(proxyBeanMethods = false)
class RegrasDeAcessoDaIdentidade {

	/**
	 * Token CSRF e login não exigem sessão (o login exige o token CSRF, verificado antes pelo filtro).
	 * Consulta do usuário, logout e troca da própria senha exigem sessão. Nenhuma rota de negócio é liberada aqui.
	 */
	@Bean
	RegrasDeAcesso regrasDaIdentidade() {
		return regras -> regras.requestMatchers(HttpMethod.GET, "/api/auth/csrf").permitAll()
			.requestMatchers(HttpMethod.POST, "/api/auth/login").permitAll()
			.requestMatchers(HttpMethod.GET, "/api/auth/eu").authenticated()
			.requestMatchers(HttpMethod.POST, "/api/auth/logout", "/api/auth/senha").authenticated();
	}

	/**
	 * Administração de usuários: Admin, Gerente e Supervisor. Que contas e perfis cada um alcança é decidido no serviço
	 * (Hierarquia), inclusive no acesso direto por id. Sessão com troca de senha pendente não tem roles e é recusada.
	 */
	@Bean
	RegrasDeAcesso regrasDaAdministracaoDeUsuarios() {
		return regras -> regras
			.requestMatchers(HttpMethod.GET, "/api/usuarios", "/api/usuarios/perfis-atribuiveis", "/api/usuarios/*",
					"/api/usuarios/*/eventos").access(Politicas.gerenciarUsuarios())
			.requestMatchers(HttpMethod.POST, "/api/usuarios").access(Politicas.gerenciarUsuarios())
			.requestMatchers(HttpMethod.PUT, "/api/usuarios/*", "/api/usuarios/*/perfil", "/api/usuarios/*/situacao",
					"/api/usuarios/*/senha-temporaria", "/api/usuarios/*/dados-pessoais").access(Politicas.gerenciarUsuarios());
	}

	/**
	 * Imagem da própria conta (as rotas não recebem id: só a conta da sessão é alterada) e fotos servidas pela chave
	 * aleatória (só de contas ativas, decidido no serviço).
	 */
	@Bean
	RegrasDeAcesso regrasDaImagemDaConta() {
		return regras -> regras
			.requestMatchers(HttpMethod.PUT, "/api/conta/imagem/avatar").access(Politicas.alterarPropriaImagem())
			.requestMatchers(HttpMethod.POST, "/api/conta/imagem/foto").access(Politicas.alterarPropriaImagem())
			.requestMatchers(HttpMethod.DELETE, "/api/conta/imagem").access(Politicas.alterarPropriaImagem())
			.requestMatchers(HttpMethod.GET, "/api/fotos/*").access(Politicas.acessarMural());
	}
}
