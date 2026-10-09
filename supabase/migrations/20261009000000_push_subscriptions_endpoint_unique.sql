-- Corrige o conflito por endpoint usado na ativação das notificações push.
-- O índice já foi aplicado no banco; este arquivo apenas registra a alteração.
-- Não altera inscrições, contas, permissões nem índices existentes.
CREATE UNIQUE INDEX IF NOT EXISTS push_subscriptions_endpoint_unique
ON public.push_subscriptions(endpoint);
