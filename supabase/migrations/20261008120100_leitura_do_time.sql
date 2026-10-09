-- =====================================================================
-- LEITURA DO TIME (08/10/2026)
--
-- Antes: o operador só via a própria linha do time e o próprio perfil,
-- então a tela dele mostrava o gestor sem nome e nunca mostrava colegas.
-- E um gestor que não fosse admin via os operadores como "Operador", sem nome.
--
-- Este arquivo pode rodar mais de uma vez sem estragar nada.
-- =====================================================================

-- 1) Função que devolve, para o OPERADOR logado, o time dele:
--    nome do time, dados do gestor e a lista de colegas (só nome, apelido e foto).
--    Ela roda com permissão de dono (SECURITY DEFINER) para conseguir ler os perfis,
--    mas só devolve o mínimo, e só do time de quem chamou.
--    Se a pessoa não é operador de ninguém, devolve vazio (null).
CREATE OR REPLACE FUNCTION public.get_my_team()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'manager_id', tm.manager_id,
    'team_name', COALESCE(t.name, 'Meu Time'),
    'manager', jsonb_build_object(
      'full_name', mp.full_name,
      'email', mp.email,
      'avatar_url', mp.avatar_url
    ),
    'teammates', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'id', o.operator_id,
               'nickname', o.nickname,
               'full_name', op.full_name,
               'avatar_url', op.avatar_url
             ) ORDER BY o.created_at)
      FROM public.team_members o
      LEFT JOIN public.profiles op ON op.id = o.operator_id
      WHERE o.manager_id = tm.manager_id
        AND o.operator_id <> auth.uid()
    ), '[]'::jsonb)
  )
  FROM public.team_members tm
  LEFT JOIN public.teams t ON t.manager_id = tm.manager_id
  LEFT JOIN public.profiles mp ON mp.id = tm.manager_id
  WHERE tm.operator_id = auth.uid()
  LIMIT 1
$$;

-- Só usuários logados podem chamar essa função.
REVOKE EXECUTE ON FUNCTION public.get_my_team() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_team() TO authenticated;

-- 2) O gestor pode ler o perfil dos próprios operadores (nome, e-mail, foto).
DROP POLICY IF EXISTS "Managers can view team profiles" ON public.profiles;
CREATE POLICY "Managers can view team profiles"
ON public.profiles FOR SELECT TO authenticated
USING (public.is_manager_of(auth.uid(), id));

-- 3) O gestor pode ler os gastos operacionais dos próprios operadores.
--    Sem isso, o "Lucro Líquido" do time não conseguia descontar esses gastos.
DROP POLICY IF EXISTS "Managers can view team operational expenses" ON public.operational_expenses;
CREATE POLICY "Managers can view team operational expenses"
ON public.operational_expenses FOR SELECT TO authenticated
USING (public.is_manager_of(auth.uid(), user_id));
