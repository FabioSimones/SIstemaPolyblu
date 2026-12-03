-- V4: cadastro de perfil e lados (TJ07a).
-- Regras confirmadas: código industrial em texto, sem duplicação (L-186); status Ativo/Inativo, perfil novo nasce
-- Ativo (RN-50); lados com código, identificação e largura de corte em mm (L-189, L-194, RN-51).
-- Limites de tamanho e de largura são escolhas técnicas reversíveis da T01, não regras industriais.
-- O serviço valida tudo antes; as restrições abaixo são defesa em profundidade e decidem as corridas.

CREATE TABLE perfis (
    id     bigint  GENERATED ALWAYS AS IDENTITY,
    -- Texto exato: letras, caixa e zeros à esquerda preservados; a unicidade compara o texto como gravado.
    codigo text    NOT NULL,
    nome   text    NOT NULL,
    status text    NOT NULL,
    -- Concorrência otimista: cada alteração soma 1; a gravação com versão antiga não altera nada.
    versao integer NOT NULL DEFAULT 0,
    CONSTRAINT pk_perfis PRIMARY KEY (id),
    CONSTRAINT uq_perfis_codigo UNIQUE (codigo),
    -- Sem espaços nas pontas (o serviço os remove): " A1" não convive com "A1" como código distinto.
    CONSTRAINT ck_perfis_codigo_nao_vazio CHECK (codigo <> '' AND codigo = btrim(codigo)),
    CONSTRAINT ck_perfis_codigo_tamanho CHECK (char_length(codigo) <= 50),
    CONSTRAINT ck_perfis_nome_nao_vazio CHECK (btrim(nome) <> ''),
    CONSTRAINT ck_perfis_nome_tamanho CHECK (char_length(nome) <= 200),
    -- Status do cadastro (RN-50); não é estado de OP (L-185 d).
    CONSTRAINT ck_perfis_status CHECK (status IN ('ATIVO', 'INATIVO'))
);

CREATE TABLE perfil_lados (
    id               bigint        GENERATED ALWAYS AS IDENTITY,
    perfil_id        bigint        NOT NULL,
    codigo           text          NOT NULL,
    identificacao    text          NOT NULL,
    -- Largura de corte da lâmina (L-189), em mm; não é dimensão física do perfil.
    largura_corte_mm numeric(6, 2) NOT NULL,
    versao           integer       NOT NULL DEFAULT 0,
    CONSTRAINT pk_perfil_lados PRIMARY KEY (id),
    -- Sem cascata: perfil não é excluído (a inativação preserva consultas, RN-50).
    CONSTRAINT fk_perfil_lados_perfil FOREIGN KEY (perfil_id) REFERENCES perfis (id),
    -- Código de lado único no mesmo perfil e livre entre perfis (escolha técnica da T01). Começa por perfil_id e
    -- também serve de índice para a chave estrangeira.
    CONSTRAINT uq_perfil_lados_perfil_codigo UNIQUE (perfil_id, codigo),
    CONSTRAINT ck_perfil_lados_codigo_nao_vazio CHECK (codigo <> '' AND codigo = btrim(codigo)),
    CONSTRAINT ck_perfil_lados_codigo_tamanho CHECK (char_length(codigo) <= 50),
    CONSTRAINT ck_perfil_lados_identificacao_nao_vazia CHECK (btrim(identificacao) <> ''),
    CONSTRAINT ck_perfil_lados_identificacao_tamanho CHECK (char_length(identificacao) <= 200),
    CONSTRAINT ck_perfil_lados_largura CHECK (largura_corte_mm > 0)
);
