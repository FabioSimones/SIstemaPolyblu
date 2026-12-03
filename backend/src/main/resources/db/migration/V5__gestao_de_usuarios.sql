-- V5: gestão de usuários (Administração → Usuários). Sem exclusão física: inativação e reativação.

-- versao: muda a cada alteração administrativa da conta e a cada troca da própria senha. Serve de concorrência
-- otimista e de "geração" das sessões: sessão aberta com versão anterior é recusada na requisição seguinte.
-- O login (tentativas_falhas, bloqueado_ate) nunca mexe nela.
-- troca_de_senha_obrigatoria: senha temporária definida por um gestor; até a troca, a sessão não acessa módulos.
ALTER TABLE usuarios
    ADD COLUMN versao                     integer NOT NULL DEFAULT 0,
    ADD COLUMN troca_de_senha_obrigatoria boolean NOT NULL DEFAULT false,
    ADD CONSTRAINT ck_usuarios_versao CHECK (versao >= 0);

-- Histórico das ações administrativas e da troca da própria senha. Nunca guarda senha nem hash.
-- de/para: nome de usuário (ALTERACAO_DO_USUARIO) ou roles separadas por vírgula (CADASTRO, TROCA_DE_PERFIL).
CREATE TABLE usuario_eventos (
    id          bigint      GENERATED ALWAYS AS IDENTITY,
    ocorrido_em timestamptz NOT NULL DEFAULT now(),
    autor_id    bigint      NOT NULL,
    usuario_id  bigint      NOT NULL,
    acao        text        NOT NULL,
    de          text,
    para        text,
    CONSTRAINT pk_usuario_eventos PRIMARY KEY (id),
    -- Sem cascata: o histórico impede apagar o usuário e preserva os vínculos de quem foi inativado.
    CONSTRAINT fk_usuario_eventos_autor FOREIGN KEY (autor_id) REFERENCES usuarios (id),
    CONSTRAINT fk_usuario_eventos_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id),
    CONSTRAINT ck_usuario_eventos_acao CHECK (acao IN ('CADASTRO', 'ALTERACAO_DO_USUARIO', 'TROCA_DE_PERFIL', 'INATIVACAO',
        'REATIVACAO', 'SENHA_TEMPORARIA', 'TROCA_DE_SENHA')),
    CONSTRAINT ck_usuario_eventos_detalhe CHECK (CASE acao
        WHEN 'CADASTRO' THEN de IS NULL AND para IS NOT NULL
        WHEN 'ALTERACAO_DO_USUARIO' THEN de IS NOT NULL AND para IS NOT NULL
        WHEN 'TROCA_DE_PERFIL' THEN de IS NOT NULL AND para IS NOT NULL
        ELSE de IS NULL AND para IS NULL END),
    CONSTRAINT ck_usuario_eventos_tamanho CHECK (char_length(de) <= 200 AND char_length(para) <= 200)
);

CREATE INDEX ix_usuario_eventos_usuario ON usuario_eventos (usuario_id, ocorrido_em DESC, id DESC);
CREATE INDEX ix_usuario_eventos_autor ON usuario_eventos (autor_id);

-- Histórico só recebe inclusões (UPDATE, DELETE e TRUNCATE recusados).
CREATE FUNCTION impedir_alteracao_de_usuario_eventos() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'O histórico de usuários não pode ser alterado nem apagado.' USING ERRCODE = 'P0001';
END $$;

CREATE TRIGGER tg_usuario_eventos_somente_inclusao BEFORE UPDATE OR DELETE ON usuario_eventos
    FOR EACH ROW EXECUTE FUNCTION impedir_alteracao_de_usuario_eventos();

CREATE TRIGGER tg_usuario_eventos_sem_truncate BEFORE TRUNCATE ON usuario_eventos
    FOR EACH STATEMENT EXECUTE FUNCTION impedir_alteracao_de_usuario_eventos();
