package polyline.mural.api;

import java.io.IOException;
import java.net.URI;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import polyline.identidade.ContaAutenticada;
import polyline.mural.aplicacao.ServicoDeInformativos;
import polyline.mural.aplicacao.ServicoDeInformativos.Pedido;
import polyline.mural.infra.InformativosJdbc.Informativo;
import polyline.plataforma.web.FalhaDeNegocio;
import polyline.plataforma.web.FalhaDeNegocio.ErroDeCampo;

@RestController
@RequestMapping("/api/informativos")
@Tag(name = "Informativos", description = """
		Administração dos informativos do mural: Admin, Gerente e Supervisor (Operador e Ajudante: **403**). Título (até 120), texto simples
		(até 2000, sem HTML), início e término (datas inclusivas no fuso da empresa), ordem de exibição (1 a 999; o 1 aparece
		primeiro) e imagem opcional com descrição para leitor de tela. Nasce como rascunho; só os publicados dentro do
		período aparecem no mural. Não há exclusão: o informativo é retirado do mural.

		Cada alteração envia a `versao` da última consulta (desatualizada: **409**). **Imagem:** JPEG ou PNG até 5 MB, de 128
		a 8000 pixels por lado; reduzida para caber em 1600 × 1600 e regravada em JPEG sem metadados. As alterações exigem o
		cabeçalho X-XSRF-TOKEN.""")
class InformativosController {

	private static final String PROBLEMA = MediaType.APPLICATION_PROBLEM_JSON_VALUE;

	private final ServicoDeInformativos servico;

	InformativosController(ServicoDeInformativos servico) {
		this.servico = servico;
	}

	@Schema(description = "Informativo na lista")
	record Resumo(long id, String titulo, @Schema(type = "string", format = "date") LocalDate inicio,
			@Schema(type = "string", format = "date") LocalDate termino, int ordem, boolean publicado,
			@Schema(allowableValues = { "Rascunho", "Agendado", "Vigente", "Encerrado" }) String situacao, String imagem, int versao) {
	}

	@Schema(description = "Informativo completo")
	record Detalhe(long id, String titulo, String texto, @Schema(type = "string", format = "date") LocalDate inicio,
			@Schema(type = "string", format = "date") LocalDate termino, int ordem, boolean publicado,
			@Schema(allowableValues = { "Rascunho", "Agendado", "Vigente", "Encerrado" }) String situacao, String imagem,
			String descricaoDaImagem, int versao) {
	}

	@Schema(description = "Dados do informativo (no cadastro, sem versao)")
	record Corpo(@Schema(example = "Parada programada da linha 2") String titulo,
			@Schema(example = "A linha 2 para na sexta-feira para manutenção preventiva.") String texto,
			@Schema(type = "string", format = "date", example = "2026-12-01") LocalDate inicio,
			@Schema(type = "string", format = "date", example = "2026-12-15") LocalDate termino, @Schema(example = "1") Integer ordem,
			@Schema(description = "Opcional; vazio = imagem decorativa") String descricaoDaImagem,
			@Schema(description = "Só na alteração") Integer versao) {

		Pedido pedido() {
			return new Pedido(titulo, texto, inicio, termino, ordem, descricaoDaImagem);
		}
	}

	@Schema(description = "Publicar (true) ou retirar do mural (false)")
	record Publicacao(Boolean publicado, Integer versao) {
	}

	static String url(UUID chave) {
		return chave == null ? null : "/api/informativos/imagens/" + chave;
	}

	private Resumo resumo(Informativo i) {
		return new Resumo(i.id(), i.titulo(), i.inicio(), i.termino(), i.ordem(), i.publicado(), servico.situacao(i).name(), url(i.imagemChave()),
				i.versao());
	}

	private Detalhe detalhe(Informativo i) {
		return new Detalhe(i.id(), i.titulo(), i.texto(), i.inicio(), i.termino(), i.ordem(), i.publicado(), servico.situacao(i).name(),
				url(i.imagemChave()), i.descricaoDaImagem(), i.versao());
	}

	private static int versao(Integer versao) {
		if (versao == null) {
			throw FalhaDeNegocio.invalido(List.of(new ErroDeCampo("versao", "Informe a versão da última consulta.")));
		}
		return versao;
	}

	@GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Lista todos os informativos, com a situação")
	List<Resumo> listar() {
		return servico.listar().stream().map(this::resumo).toList();
	}

	@GetMapping(path = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Consulta um informativo")
	@ApiResponse(responseCode = "200", description = "Encontrado")
	@ApiResponse(responseCode = "404", description = "Inexistente", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	Detalhe obter(@PathVariable long id) {
		return detalhe(servico.obter(id));
	}

	@PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Cadastra um informativo (rascunho)")
	@ApiResponse(responseCode = "201", description = "Cadastrado")
	@ApiResponse(responseCode = "400", description = "Dados inválidos (lista em erros)", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	ResponseEntity<Detalhe> cadastrar(@AuthenticationPrincipal ContaAutenticada conta, @RequestBody Corpo corpo) {
		Detalhe criado = detalhe(servico.cadastrar(corpo.pedido(), conta.id()));
		return ResponseEntity.created(URI.create("/api/informativos/" + criado.id())).body(criado);
	}

	@PutMapping(path = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Altera título, texto, período, ordem e descrição da imagem")
	@ApiResponse(responseCode = "200", description = "Alterado")
	@ApiResponse(responseCode = "409", description = "Versão desatualizada", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	Detalhe alterar(@AuthenticationPrincipal ContaAutenticada conta, @PathVariable long id, @RequestBody Corpo corpo) {
		return detalhe(servico.alterar(id, corpo.pedido(), versao(corpo.versao()), conta.id()));
	}

	@PutMapping(path = "/{id}/publicacao", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Publica no mural ou retira dele")
	Detalhe publicar(@AuthenticationPrincipal ContaAutenticada conta, @PathVariable long id, @RequestBody Publicacao corpo) {
		if (corpo.publicado() == null) {
			throw FalhaDeNegocio.invalido(List.of(new ErroDeCampo("publicado", "Informe se o informativo deve ser publicado.")));
		}
		return detalhe(servico.publicar(id, corpo.publicado(), versao(corpo.versao()), conta.id()));
	}

	@PostMapping(path = "/{id}/imagem", consumes = MediaType.MULTIPART_FORM_DATA_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Envia ou troca a imagem", description = "Campo multipart `arquivo`; `versao` na consulta.")
	@ApiResponse(responseCode = "200", description = "Imagem trocada")
	@ApiResponse(responseCode = "400", description = "Formato, dimensões ou arquivo ilegível", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	@ApiResponse(responseCode = "413", description = "Acima de 5 MB", content = @Content(mediaType = PROBLEMA, schema = @Schema(implementation = ProblemDetail.class)))
	Detalhe trocarImagem(@AuthenticationPrincipal ContaAutenticada conta, @PathVariable long id, @RequestParam int versao,
			@RequestPart("arquivo") MultipartFile arquivo) throws IOException {
		return detalhe(servico.trocarImagem(id, arquivo.getBytes(), versao, conta.id()));
	}

	@DeleteMapping(path = "/{id}/imagem", produces = MediaType.APPLICATION_JSON_VALUE)
	@Operation(summary = "Remove a imagem")
	Detalhe removerImagem(@AuthenticationPrincipal ContaAutenticada conta, @PathVariable long id, @RequestParam int versao) {
		return detalhe(servico.removerImagem(id, versao, conta.id()));
	}
}
