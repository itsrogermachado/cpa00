-- Corrige o conflito por endpoint usado na ativação das notificações push.
-- Não altera inscrições, contas, permissões nem índices existentes.
CREATE UNIQUE INDEX push_subscriptions_endpoint_unique
ON public.push_subscriptions(endpoint);