package polyline.identidade.api;

import java.net.URI;
import java.time.OffsetDateTime;
import java.util.List;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import polyline.identidade.Role;
import polyline.identidade.aplicacao.ServicoDeUsuarios;
import polyline.identidade.aplicacao.ServicoDeUsuarios.DadosInformados;
import polyline.identidade.aplicacao.ServicoDeUsuarios.Detalhe;
import polyline.identidade.infra.ContaDaSessao;
import polyline.identidade.infra.ContasJdbc.Conta;
import polyline.identidade.infra.ContasJdbc.DadosPessoais;
import polyline.identidade.infra.ContasJdbc.Evento;

@RestController
@RequestMapping(path = "/api/usuarios", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Usuários", description = """
		Administração de usuários: Admin, Gerente e Supervisor. Sem exclusão: a conta é inativada e pode ser reativada.

		- **Hierarquia:** Admin gerencia todos os perfis; Gerente, Supervisor, Operador e Ajudante de operador; Supervisor,
		  Operador e Ajudante de operador. Operador e Ajudante não gerenciam contas. Conta fora da hierarquia responde
		  **404**, inclusive no acesso direto por id; perfil acima do permitido responde **403**. A própria conta não é
		  alterada aqui (**403**).
		- **Dados pessoais:** nome completo e data de nascimento obrigatórios no cadastro; apelido, e-mail e telefone
		  opcionais. A lista traz só o nome completo; nascimento e contatos, só o detalhe. A alteração dos dados pessoais
		  tem versão própria (`dadosPessoais.versao`) e **não** encerra as sessões da conta.
		- **Sessões:** inativação, troca de perfil, troca do nome de usuário e senha temporária encerram as sessões abertas
		  da conta (a próxima requisição dela responde 401). Reativar não devolve sessões antigas.
		- **Senha temporária:** a conta só acessa os módulos depois de trocá-la (POST /api/auth/senha). Senhas nunca voltam
		  nas respostas.
		- Pelo menos um Admin ativo é mantido (**409**). Cada alteração envia a `versao` da última consulta; versão
		  desatualizada responde **409** sem gravar. As alterações exigem o cabeçalho X-XSRF-TOKEN.""")
class UsuariosController {

	private static final String PROBLEMA = MediaType.APPLICATION_PROBLEM_JSON_VALUE;

	private final ServicoDeUsuarios servico;

	UsuariosController(ServicoDeUsuarios servico) {
		this.servico = servico;
	}

	@Schema(description = "Conta de usuário na lista (sem nascimento nem contatos)")
	record UsuarioResposta(long id, @Schema(example = "maria.souza") String usuario,
			@Schema(description = "Nulo se ainda não informado", example = "Maria de Souza") String nomeCompleto,
			@Schema(example = "[\"Operador\"]") List<String> perfis,
			@Schema(allowableValues = { "Ativo", "Inativo" }) String situacao,
			@Schema(description = "Ainda não trocou a senha temporária") boolean trocaDeSenhaPendente, int versao,
			OffsetDateTime criadoEm) {

		static UsuarioResposta de(Conta conta) {
			return new UsuarioResposta(conta.id(), conta.usuario(), conta.nomeCompleto(), nomes(conta.roles().stream().sorted().toList()),
					conta.ativo() ? "Ativo" : "Inativo", conta.trocaDeSenhaObrigatoria(), conta.versao(), conta.criadoEm());
		}
	}

	@Schema(description = "Dados pessoais da conta. Campos nulos: não informados; versao 0: nunca informados (conta anterior)")
	record DadosPessoaisResposta(@Schema(example = "Maria de Souza") String nomeCompleto, @Schema(example = "Mari") String apelido,
			@Schema(type = "string", format = "date", example = "1990-05-03") String dataNascimento,
			@Schema(example = "maria.souza@exemplo.com.br") String email,
			@Schema(description = "Só dígitos, com DDD", example = "11912345678") String telefone,
			@Schema(description = "Versão dos dados pessoais, enviada na alteração deles") int versao) {

		static DadosPessoaisResposta de(DadosPessoais d) {
			return new DadosPessoaisResposta(d.nomeCompleto(), d.apelido(), d.dataNascimento() == null ? null : d.dataNascimento().toString(),
					d.email(), d.telefone(), d.versao());
		}
	}

	@Schema(description = "Conta de usuário com os dados pessoais (consulta e respostas das alterações)")
	record UsuarioDetalhe(long id, @Schema(example = "maria.souza") String usuario, String nomeCompleto,
			@Schema(example = "[\"Operador\"]") List<String> perfis,
			@Schema(allowableValues = { "Ativo", "Inativo" }) String situacao,
			@Schema(description = "Ainda não trocou a senha temporária") boolean trocaDeSenhaPendente,
			@Schema(description = "Versão da conta (nome, perfil, situação e senha temporária)") int versao,
			OffsetDateTime criadoEm, DadosPessoaisResposta dadosPessoais) {

		static UsuarioDetalhe de(Detalhe detalhe) {
			UsuarioResposta c = UsuarioResposta.de(detalhe.conta());
			return new UsuarioDetalhe(c.id(), c.usuario(), c.nomeCompleto(), c.perfis(), c.situacao(), c.trocaDeSenhaPendente(), c.versao(),
					c.criadoEm(), DadosPessoaisResposta.de(detalhe.dados()));
		}
	}

	@Schema(description = "Ação registrada no histórico da conta")
	record EventoResposta(long id, OffsetDateTime ocorridoEm, @Schema(description = "Nome de usuário atual de quem fez a ação") String autor,
			@Schema(allowableValues = { "CADASTRO", "ALTERACAO_DO_USUARIO", "TROCA_DE_PERFIL", "INATIVACAO", "REATIVACAO",
					"SENHA_TEMPORARIA", "TROCA_DE_SENHA", "ALTERACAO_DOS_DADOS_PESSOAIS" }) String acao,
			@Schema(description = "Valor anterior (nome de usuário ou perfis)") String de,
			@Schema(description = "Valor novo (nome de usuário ou perfis). Na alteração dos dados pessoais, só os nomes dos campos alterados, nunca os valores", example = "telefone,apelido") String para) {

		static EventoResposta de(Evento evento) {
			return new EventoResposta(evento.id(), evento.ocorridoEm(), evento.autor(), evento.acao().name(), perfis(evento.de()),
					perfis(evento.para()));
		}

		/** Roles gravadas como "ADMIN,OPERADOR" saem com o nome exibido ("Admin, Operador"); nome de usuário fica igual. */
		private static String perfis(String valor) {
			if (valor == null) {
				return null;
			}
			List<String> partes = List.of(valor.split(","));
			boolean saoRoles = partes.stream().allMatch(p -> java.util.Arrays.stream(Role.values()).anyMatch(r -> r.name().equals(p)));
			return saoRoles ? String.join(", ", nomes(partes.stream().map(Role::valueOf).toList())) : valor;
		}
	}

	record NovoUsuario(@Schema(example = "maria.souza") String usuario, @Schema(example = "Operador") String perfil,
			@Schema(format = "password") String senhaTemporaria, @Schema(example = "Maria de Souza") String nomeCompleto,
			@Schema(type = "string", format = "date", example = "1990-05-03") String dataNascimento,
			@Schema(description = "Opcional", example = "Mari") String apelido,
			@Schema(description = "Opcional", example = "maria.souza@exemplo.com.br") String email,
			@Schema(description = "Opcional; com DDD. Espaços, parênteses e hífen são aceitos", example = "(11) 91234-5678") String telefone) {

		DadosInformados dados() {
			return new DadosInformados(nomeCompleto, apelido, dataNascimento, email, telefone);
		}

		@Override
		public String toString() {
			return "NovoUsuario[usuario=" + usuario + ", perfil=" + perfil + ", senhaTemporaria=***, dados pessoais=***]";
		}
	}

	record AlteracaoDosDadosPessoais(@Schema(example = "Maria de Souza") String nomeCompleto,
			@Schema(type = "string", format = "date", example = "1990-05-03") String dataNascimento,
			@Schema(example = "Mari") String apelido, @Schema(example = "maria.souza@exemplo.com.br") String email,
			@Schema(example = "(11) 91234-5678") String telefone,
			@Schema(description = "dadosPessoais.versao da última consulta (0 se a conta ainda não tinha dados)") Integer versao) {

		@Override
		public String toString() {
			return "AlteracaoDosDadosPessoais[***, versao=" + versao + "]";
		}
	}

	record AlteracaoDoUsuario(@Schema(example = "maria.souza") String usuario, Integer versao) {
	}

	record AlteracaoDoPerfil(@Schema(example = "Supervisor") String perfil, Integer versao) {
	}

	record AlteracaoDaSituacao(@Schema(allowableValues = { "Ativo", "Inativo" }) String situacao, Integer versao) {
	}

	record NovaSenhaTemporaria(@Schema(format = "password") String senhaTemporaria, Integer versao) {

		@Override
		public String toString() {
			return "NovaSenhaTemporaria[***]";
		}
	}

	private static List<String> nomes(List<Role> roles) {
		return roles.stream().map(Role::nome).toList();
	}

	@GetMapping
	@Operation(summary = "Lista as contas que o gestor gerencia", description = "Inclui as inativas; não inclui a própria conta.")
	List<UsuarioResposta> listar(@AuthenticationPrincipal ContaDaSessao gestor) {
		return servico.listar(gestor).stream().map(UsuarioResposta::de).toList();
	}

	@GetMapping("/perfis-atribuiveis")
	@Operation(summary = "Perfis que o gestor pode atribuir", description = "Na ordem Admin, Gerente, Supervisor, Operador, Ajudante de operador.")
	List<String> perfisAtribuiveis(@AuthenticationPrincipal ContaDaSessao gestor) {
		return nomes(servico.perfisAtribuiveis(gestor).stream().sorted().toList());
	}

	@GetMapping("/{id}")
	@Operation(summary = "Consulta uma conta")
	@ApiResponse(responseCode = "200", description = "Conta encontrada")
	@ApiResponse(responseCode = "403", description = "A própria conta", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "404", description = "Inexistente ou fora da hierarquia", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	UsuarioDetalhe obter(@AuthenticationPrincipal ContaDaSessao gestor, @PathVariable long id) {
		return UsuarioDetalhe.de(servico.obter(gestor, id));
	}

	@GetMapping("/{id}/eventos")
	@Operation(summary = "Histórico de ações da conta", description = "Do mais recente ao mais antigo. Nunca contém senhas.")
	@ApiResponse(responseCode = "200", description = "Histórico")
	@ApiResponse(responseCode = "404", description = "Inexistente ou fora da hierarquia", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	List<EventoResposta> eventos(@AuthenticationPrincipal ContaDaSessao gestor, @PathVariable long id) {
		return servico.eventos(gestor, id).stream().map(EventoResposta::de).toList();
	}

	@PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Cadastra uma conta", description = "A conta nasce Ativa, com a senha temporária informada e troca obrigatória no primeiro acesso. Nome completo e data de nascimento são obrigatórios.")
	@ApiResponse(responseCode = "201", description = "Conta cadastrada")
	@ApiResponse(responseCode = "400", description = "Dados inválidos (lista em erros)", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "403", description = "Perfil acima do permitido", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "409", description = "Nome de usuário em uso", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	ResponseEntity<UsuarioDetalhe> criar(@AuthenticationPrincipal ContaDaSessao gestor, @RequestBody NovoUsuario corpo) {
		Detalhe detalhe = servico.criar(gestor, corpo.usuario(), corpo.perfil(), corpo.senhaTemporaria(), corpo.dados());
		return ResponseEntity.created(URI.create("/api/usuarios/" + detalhe.conta().id())).body(UsuarioDetalhe.de(detalhe));
	}

	@PutMapping(path = "/{id}/dados-pessoais", consumes = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Altera os dados pessoais", description = "Substitui os cinco campos (opcional vazio é apagado). Não encerra as sessões da conta. Nome completo e nascimento, depois de informados, não podem ser apagados.")
	@ApiResponse(responseCode = "200", description = "Alteração gravada")
	@ApiResponse(responseCode = "400", description = "Dados inválidos (lista em erros)", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "403", description = "A própria conta", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "404", description = "Inexistente ou fora da hierarquia", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "409", description = "Versão dos dados pessoais desatualizada", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	UsuarioDetalhe alterarDadosPessoais(@AuthenticationPrincipal ContaDaSessao gestor, @PathVariable long id,
			@RequestBody AlteracaoDosDadosPessoais corpo) {
		var dados = new DadosInformados(corpo.nomeCompleto(), corpo.apelido(), corpo.dataNascimento(), corpo.email(), corpo.telefone());
		return UsuarioDetalhe.de(servico.alterarDadosPessoais(gestor, id, dados, corpo.versao()));
	}

	@PutMapping(path = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Altera o nome de usuário", description = "Encerra as sessões abertas da conta.")
	@ApiResponse(responseCode = "200", description = "Alteração gravada")
	@ApiResponse(responseCode = "404", description = "Inexistente ou fora da hierarquia", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "409", description = "Nome em uso ou versão desatualizada", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	UsuarioDetalhe alterar(@AuthenticationPrincipal ContaDaSessao gestor, @PathVariable long id, @RequestBody AlteracaoDoUsuario corpo) {
		return UsuarioDetalhe.de(servico.alterarUsuario(gestor, id, corpo.usuario(), corpo.versao()));
	}

	@PutMapping(path = "/{id}/perfil", consumes = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Troca o perfil da conta", description = "Encerra as sessões abertas da conta.")
	@ApiResponse(responseCode = "200", description = "Alteração gravada")
	@ApiResponse(responseCode = "403", description = "Perfil acima do permitido ou a própria conta", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "404", description = "Inexistente ou fora da hierarquia", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "409", description = "Último Admin ativo ou versão desatualizada", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	UsuarioDetalhe alterarPerfil(@AuthenticationPrincipal ContaDaSessao gestor, @PathVariable long id, @RequestBody AlteracaoDoPerfil corpo) {
		return UsuarioDetalhe.de(servico.alterarPerfil(gestor, id, corpo.perfil(), corpo.versao()));
	}

	@PutMapping(path = "/{id}/situacao", consumes = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Inativa ou reativa a conta", description = "Inativar encerra as sessões abertas; reativar não as devolve.")
	@ApiResponse(responseCode = "200", description = "Alteração gravada")
	@ApiResponse(responseCode = "403", description = "A própria conta", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "404", description = "Inexistente ou fora da hierarquia", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "409", description = "Último Admin ativo ou versão desatualizada", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	UsuarioDetalhe alterarSituacao(@AuthenticationPrincipal ContaDaSessao gestor, @PathVariable long id, @RequestBody AlteracaoDaSituacao corpo) {
		return UsuarioDetalhe.de(servico.alterarSituacao(gestor, id, corpo.situacao(), corpo.versao()));
	}

	@PutMapping(path = "/{id}/senha-temporaria", consumes = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Define uma nova senha temporária", description = "Troca obrigatória no próximo acesso; encerra as sessões abertas e desfaz o bloqueio por tentativas.")
	@ApiResponse(responseCode = "200", description = "Senha temporária definida (a senha não volta na resposta)")
	@ApiResponse(responseCode = "404", description = "Inexistente ou fora da hierarquia", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "409", description = "Versão desatualizada", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	UsuarioDetalhe definirSenhaTemporaria(@AuthenticationPrincipal ContaDaSessao gestor, @PathVariable long id,
			@RequestBody NovaSenhaTemporaria corpo) {
		return UsuarioDetalhe.de(servico.definirSenhaTemporaria(gestor, id, corpo.senhaTemporaria(), corpo.versao()));
	}
}
