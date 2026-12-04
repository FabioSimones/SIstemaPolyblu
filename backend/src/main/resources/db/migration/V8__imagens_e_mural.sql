-- V8: imagem do perfil, apresentação da modal de aniversário e informativos do mural (2026-12-03).

-- Imagem da própria conta: um avatar predefinido OU uma foto enviada, nunca os dois. Sem linha = imagem padrão (inicial).
-- Tabela 1:1 própria, como os dados pessoais (V7): mudar a imagem não toca em usuarios.versao e não encerra sessões.
-- A foto já chega processada pela aplicação (JPEG 256 x 256, sem metadados); a chave é gerada no servidor a cada envio
-- e é o único identificador exposto (a URL não revela o id da conta). Remover a imagem apaga a linha (e os bytes).
CREATE TABLE usuario_imagens (
    usuario_id    bigint      NOT NULL,
    avatar        text,
    foto_chave    uuid,
    foto          bytea,
    atualizado_em timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_usuario_imagens PRIMARY KEY (usuario_id),
    -- Sem cascata, como as demais tabelas da conta: usuários não são apagados.
    CONSTRAINT fk_usuario_imagens_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id),
    CONSTRAINT uq_usuario_imagens_foto_chave UNIQUE (foto_chave),
    CONSTRAINT ck_usuario_imagens_avatar CHECK (avatar ~ '^avatar-0[1-8]$'),
    CONSTRAINT ck_usuario_imagens_uma_imagem CHECK (
        (avatar IS NOT NULL AND foto_chave IS NULL AND foto IS NULL)
        OR (avatar IS NULL AND foto_chave IS NOT NULL AND foto IS NOT NULL)),
    CONSTRAINT ck_usuario_imagens_foto_tamanho CHECK (octet_length(foto) BETWEEN 1 AND 262144)
);

-- Modal de aniversário: uma apresentação por usuário e por data no fuso da empresa (proposta, não decisão aprovada).
-- A data vem da aplicação (relógio da empresa), nunca de current_date. Linhas com mais de 30 dias são apagadas pela
-- aplicação a cada registro.
-- A chave estrangeira atravessa os módulos (mural -> identidade) no mesmo banco: aceita e registrada.
CREATE TABLE aniversario_apresentacoes (
    usuario_id     bigint      NOT NULL,
    data           date        NOT NULL,
    apresentada_em timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_aniversario_apresentacoes PRIMARY KEY (usuario_id, data),
    CONSTRAINT fk_aniversario_apresentacoes_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
);

-- Informativos do mural: Admin e Gerente cadastram, editam, publicam e retiram; sem exclusão.
-- Período em datas inclusivas no fuso da empresa. Texto simples (sem HTML). Imagem opcional, já processada
-- (JPEG até 1600 px, sem metadados), com chave gerada no servidor; listas nunca selecionam a coluna imagem.
CREATE TABLE informativos (
    id                  bigint      GENERATED ALWAYS AS IDENTITY,
    titulo              text        NOT NULL,
    texto               text        NOT NULL,
    inicio              date        NOT NULL,
    termino             date        NOT NULL,
    ordem               integer     NOT NULL,
    publicado           boolean     NOT NULL DEFAULT false,
    imagem_chave        uuid,
    imagem              bytea,
    descricao_da_imagem text,
    versao              integer     NOT NULL DEFAULT 1,
    criado_por          bigint      NOT NULL,
    criado_em           timestamptz NOT NULL DEFAULT now(),
    atualizado_por      bigint      NOT NULL,
    atualizado_em       timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_informativos PRIMARY KEY (id),
    CONSTRAINT fk_informativos_criado_por FOREIGN KEY (criado_por) REFERENCES usuarios (id),
    CONSTRAINT fk_informativos_atualizado_por FOREIGN KEY (atualizado_por) REFERENCES usuarios (id),
    CONSTRAINT uq_informativos_imagem_chave UNIQUE (imagem_chave),
    CONSTRAINT ck_informativos_titulo CHECK (titulo = btrim(titulo) AND char_length(titulo) BETWEEN 1 AND 120),
    CONSTRAINT ck_informativos_texto CHECK (texto = btrim(texto) AND char_length(texto) BETWEEN 1 AND 2000),
    CONSTRAINT ck_informativos_periodo CHECK (termino >= inicio),
    CONSTRAINT ck_informativos_ordem CHECK (ordem BETWEEN 1 AND 999),
    CONSTRAINT ck_informativos_imagem CHECK ((imagem_chave IS NULL) = (imagem IS NULL)),
    CONSTRAINT ck_informativos_imagem_tamanho CHECK (octet_length(imagem) BETWEEN 1 AND 1048576),
    CONSTRAINT ck_informativos_descricao CHECK (descricao_da_imagem = btrim(descricao_da_imagem)
        AND char_length(descricao_da_imagem) BETWEEN 1 AND 250),
    CONSTRAINT ck_informativos_versao CHECK (versao >= 1)
);

-- Mural: só os publicados, filtrados pelo período.
CREATE INDEX ix_informativos_publicados ON informativos (inicio, termino) WHERE publicado;
CREATE INDEX ix_informativos_criado_por ON informativos (criado_por);
CREATE INDEX ix_informativos_atualizado_por ON informativos (atualizado_por);
