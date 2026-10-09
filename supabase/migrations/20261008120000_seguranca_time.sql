-- =====================================================================
-- SEGURANÇA DO TIME (08/10/2026)
--
-- Problema: a regra antiga deixava qualquer usuário logado criar uma linha
-- em team_members dizendo "eu sou gestor de Fulano". Como as operações,
-- gastos e cooperações liberam leitura para o gestor, isso bastava para
-- ler as finanças de qualquer pessoa.
--
-- Correção: o navegador só pode LER o vínculo, TROCAR O APELIDO e REMOVER
-- alguém do time. Criar vínculo agora só acontece pela função do servidor
-- create-team-operator (que usa a chave de serviço e não passa por estas regras).
--
-- Este arquivo pode rodar mais de uma vez sem estragar nada.
-- =====================================================================

-- 1) Tira a regra "gestor pode tudo" e põe regras separadas por ação.
DROP POLICY IF EXISTS "Managers have full control of their team" ON public.team_members;
DROP POLICY IF EXISTS "Managers can view their team members" ON public.team_members;
DROP POLICY IF EXISTS "Managers can update member nickname" ON public.team_members;
DROP POLICY IF EXISTS "Managers can remove team members" ON public.team_members;

-- O gestor enxerga as linhas do próprio time.
CREATE POLICY "Managers can view their team members"
ON public.team_members FOR SELECT TO authenticated
USING (auth.uid() = manager_id);

-- O gestor pode editar linhas do próprio time (na prática, só o apelido: ver item 2).
CREATE POLICY "Managers can update member nickname"
ON public.team_members FOR UPDATE TO authenticated
USING (auth.uid() = manager_id)
WITH CHECK (auth.uid() = manager_id);

-- O gestor pode tirar alguém do próprio time.
CREATE POLICY "Managers can remove team members"
ON public.team_members FOR DELETE TO authenticated
USING (auth.uid() = manager_id);

-- (A regra "Operators can view their team", em que o operador vê a própria linha, continua igual.)

-- 2) Mesmo com a regra de UPDATE, o navegador só pode mexer na coluna do apelido.
--    Assim ninguém troca o operator_id para "roubar" outra pessoa.
--    E ninguém cria linha pelo navegador: não existe regra de INSERT e tiramos a permissão.
REVOKE INSERT, UPDATE ON public.team_members FROM anon, authenticated;
GRANT UPDATE (nickname) ON public.team_members TO authenticated;

-- 3) As funções que dizem "quem é gestor de quem" não precisam ficar abertas
--    para visitantes sem login. Usuários logados continuam podendo, porque
--    as regras de leitura das operações dependem delas.
REVOKE EXECUTE ON FUNCTION public.is_manager_of(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_team_operator_ids(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_manager_of(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_team_operator_ids(uuid) TO authenticated;

-- 4) Limpeza: apaga as linhas "Meu Time" de quem nunca teve operador.
--    Elas eram criadas sem querer para todo usuário que abria a aba.
DELETE FROM public.teams t
WHERE t.name = 'Meu Time'
  AND NOT EXISTS (SELECT 1 FROM public.team_members m WHERE m.manager_id = t.manager_id);
