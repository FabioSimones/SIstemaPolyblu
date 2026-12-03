package polyline.perfis;

import java.math.BigDecimal;

/** Lado disponível no perfil (L-194, RN-51), com a largura de corte da lâmina em mm, escala 2 (L-189). */
public record LadoDoPerfil(long id, String codigo, String identificacao, BigDecimal larguraCorteMm, int versao) {
}
