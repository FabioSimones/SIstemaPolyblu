-- V6: role Ajudante de operador (2026-12-02). A V2 não é editada: o CHECK das roles é recriado com o valor novo.
-- O Ajudante tem as mesmas consultas da Laminação disponíveis ao Operador e não administra contas; isso é decidido nas
-- políticas da aplicação, não aqui.
ALTER TABLE usuario_roles
    DROP CONSTRAINT ck_usuario_roles_role,
    ADD CONSTRAINT ck_usuario_roles_role CHECK (role IN ('ADMIN', 'GERENTE', 'SUPERVISOR', 'OPERADOR', 'AJUDANTE'));
