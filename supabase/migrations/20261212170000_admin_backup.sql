BEGIN;
SET LOCAL lock_timeout = '3s';

-- Um único resultado agregado evita o limite de linhas da API e mantém o mesmo
-- snapshot para registros, lançamentos e inventário de arquivos.
CREATE FUNCTION public.admin_backup_snapshot(requester uuid)
RETURNS json LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT json_build_object(
    'exported_at', statement_timestamp(),
    'tables', json_build_object(
    'profiles', (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM public.profiles r),
    'user_roles', (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM public.user_roles r),
    'operations', (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM public.operations r),
    'operation_methods', (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM public.operation_methods r),
    'expenses', (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM public.expenses r),
    'expense_categories', (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM public.expense_categories r),
    'goals', (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM public.goals r),
    'dutching_history', (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM public.dutching_history r),
    'tutorials', (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM public.tutorials r),
    'tutorial_links', (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM public.tutorial_links r),
    'cooperation_changes', (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM public.cooperation_changes r),
    'cooperations', (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM public.cooperations r),
    'team_activity', (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM public.team_activity r),
    'operational_expenses', (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM public.operational_expenses r),
    'push_subscriptions', (SELECT coalesce(json_agg(json_build_object('id', r.id, 'user_id', r.user_id, 'created_at', r.created_at) ORDER BY r.id), '[]') FROM public.push_subscriptions r),
    'balance_adjustments', (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM public.balance_adjustments r),
    'team_members', (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM public.team_members r),
    'notifications', (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM public.notifications r),
    'suggestions', (SELECT coalesce(json_agg(CASE WHEN r.is_anonymous THEN to_jsonb(r) - 'user_id' ELSE to_jsonb(r) END ORDER BY r.id), '[]') FROM public.suggestions r),
    'teams', (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM public.teams r),
    'goal_push_completions', (SELECT coalesce(json_agg(r ORDER BY r.id), '[]') FROM public.goal_push_completions r)
    ),
    'files', (
      SELECT coalesce(json_agg(json_build_object(
        'bucket', o.bucket_id, 'path', o.name, 'size', o.metadata->>'size',
        'etag', o.metadata->>'eTag'
      ) ORDER BY o.bucket_id, o.name), '[]')
      FROM storage.objects o
      WHERE o.bucket_id IN ('avatars', 'methods', 'products', 'tutorials')
    )
  )
  WHERE EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = requester AND role = 'admin');
$$;

REVOKE ALL ON FUNCTION public.admin_backup_snapshot(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_backup_snapshot(uuid) TO service_role;
COMMIT;
