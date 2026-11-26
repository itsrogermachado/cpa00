-- Restringe leitura de métodos de operação: métodos globais (sem criador), próprios,
-- dos operadores do meu time, ou admin.
DROP POLICY IF EXISTS "Authenticated users can view methods" ON public.operation_methods;
CREATE POLICY "Users can view global, own or team methods"
ON public.operation_methods FOR SELECT TO authenticated
USING (
  created_by IS NULL
  OR created_by = auth.uid()
  OR public.is_manager_of(auth.uid(), created_by)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

-- Tutoriais foram removidos do app: leitura apenas para admin.
DROP POLICY IF EXISTS "Authenticated users can view tutorial links" ON public.tutorial_links;
CREATE POLICY "Admins can view tutorial links"
ON public.tutorial_links FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "All authenticated users can view tutorials" ON public.tutorials;
CREATE POLICY "Admins can view tutorials"
ON public.tutorials FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));
