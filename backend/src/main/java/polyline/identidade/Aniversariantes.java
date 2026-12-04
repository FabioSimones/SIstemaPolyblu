package polyline.identidade;

import java.util.List;

/**
 * Aniversariantes de um mês, só de contas ativas com nome completo e nascimento informados. Devolve só o dia e o mês
 * (o ano não sai do banco), o nome completo e a imagem. O {@code conta} serve só para desempate estável; não vai para
 * respostas da API.
 */
public interface Aniversariantes {

	record Aniversariante(long conta, String nome, int dia, int mes, ImagemDePerfil imagem) {
	}

	List<Aniversariante> doMes(int mes);
}
