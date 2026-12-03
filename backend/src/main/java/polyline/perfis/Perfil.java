package polyline.perfis;

import java.util.List;

/**
 * Perfil cadastrado (L-183): ID interno distinto do código industrial (L-185 a), código em texto e único (L-186),
 * status (RN-50) e lados disponíveis (L-194). Dimensões físicas não são cadastradas (opcionais e não definidas, L-188 b).
 */
public record Perfil(long id, String codigo, String nome, StatusDoPerfil status, int versao, List<LadoDoPerfil> lados) {
}
