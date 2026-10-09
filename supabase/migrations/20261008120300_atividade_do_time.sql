-- =====================================================================
-- ATIVIDADE DO TIME + TEMPO REAL (08/10/2026)
--
-- O que faz:
-- 1) Cria a tabela team_activity: o "histórico" do time. Cada vez que um
--    operador cria, edita ou apaga uma operação, ou lança/atualiza/apaga uma
--    cooperação ou CPA, o próprio banco grava uma linha aqui, já com a frase
--    pronta ("João lucrou +R$ 45,20 💚"). Essa frase é usada no aviso do
--    painel e no push do celular, então os dois dizem sempre a mesma coisa.
-- 2) Depois de gravar a linha, o banco chama a função do servidor
--    notify-team-manager, que manda o push para o celular do gestor.
--    A chamada leva uma senha guardada no cofre do banco (vault), com o nome
--    team_notify_secret. A senha NÃO fica neste arquivo.
-- 3) Liga o tempo real nas tabelas que o app escuta. Antes a lista estava
--    vazia, então nada atualizava sozinho.
-- 4) Remove os gatilhos antigos que chamavam a função "push-notification",
--    que não estava no projeto e mandava sem senha.
--
-- Este arquivo pode rodar mais de uma vez sem estragar nada.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 4) Gatilhos antigos fora
-- ---------------------------------------------------------------------
DROP TRIGGER IF EXISTS on_operation_created ON public.operations;
DROP TRIGGER IF EXISTS on_cooperation_created ON public.cooperations;
DROP FUNCTION IF EXISTS public.notify_on_record_change();
DROP FUNCTION IF EXISTS public.notify_on_operation();

-- ---------------------------------------------------------------------
-- 1) Tabela do histórico
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.team_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manager_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  operator_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- Tipo do que aconteceu.
  kind text NOT NULL CHECK (kind IN ('op_create','op_update','op_delete','coop_create','coop_update','coop_delete')),
  -- Id do registro de origem (operação ou cooperação). Pode já ter sido apagado.
  source_id uuid,
  -- Valor do evento: lucro da operação (retorno - investido) ou variação da cooperação.
  amount numeric NOT NULL DEFAULT 0,
  -- Só na edição de operação: o lucro de antes.
  previous_amount numeric,
  operator_name text,
  method_name text,
  -- Frase pronta, usada no aviso do painel e no push.
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_team_activity_manager_created ON public.team_activity (manager_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_team_activity_operator ON public.team_activity (operator_id);

ALTER TABLE public.team_activity ENABLE ROW LEVEL SECURITY;

-- Quem lê: o gestor do time e o próprio operador. Ninguém escreve pelo navegador:
-- só os gatilhos do banco gravam aqui.
DROP POLICY IF EXISTS "Manager and operator can view team activity" ON public.team_activity;
CREATE POLICY "Manager and operator can view team activity"
ON public.team_activity FOR SELECT TO authenticated
USING (auth.uid() = manager_id OR auth.uid() = operator_id);

REVOKE INSERT, UPDATE, DELETE ON public.team_activity FROM anon, authenticated;

-- ---------------------------------------------------------------------
-- Ajudantes de texto
-- ---------------------------------------------------------------------

-- Formata dinheiro do jeito brasileiro, sem sinal: 1240.5 -> "R$ 1.240,50".
CREATE OR REPLACE FUNCTION public.fmt_brl(v numeric)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT 'R$ ' || translate(to_char(abs(COALESCE(v, 0)), 'FM999,999,999,990.00'), ',.', '.,')
$$;

-- Mesma coisa, com sinal na frente: +R$ 45,20 ou −R$ 15,00.
CREATE OR REPLACE FUNCTION public.fmt_brl_sinal(v numeric)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE WHEN COALESCE(v, 0) >= 0 THEN '+' ELSE '−' END || public.fmt_brl(v)
$$;

-- Só os gatilhos usam essas duas; ninguém de fora precisa chamar.
REVOKE EXECUTE ON FUNCTION public.fmt_brl(numeric) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fmt_brl_sinal(numeric) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------
-- Gatilho das OPERAÇÕES
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.registrar_atividade_operacao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  linha public.operations;      -- a operação (nova, ou a antiga quando foi apagada)
  v_manager uuid;
  v_nome text;
  v_metodo text;
  v_lucro numeric;
  v_lucro_antes numeric;
  v_kind text;
  v_title text;
  v_body text;
BEGIN
  linha := CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;

  -- Edição que não mudou valor, método nem data não vira aviso.
  IF TG_OP = 'UPDATE'
     AND NEW.invested_amount = OLD.invested_amount
     AND NEW.return_amount = OLD.return_amount
     AND NEW.method_id IS NOT DISTINCT FROM OLD.method_id
     AND NEW.operation_date = OLD.operation_date THEN
    RETURN NULL;
  END IF;

  -- Quem é o gestor desse operador? Se não tem time, não há para quem avisar.
  SELECT tm.manager_id, COALESCE(NULLIF(tm.nickname, ''), p.full_name, 'Operador')
    INTO v_manager, v_nome
  FROM team_members tm
  LEFT JOIN profiles p ON p.id = tm.operator_id
  WHERE tm.operator_id = linha.user_id
  LIMIT 1;

  IF v_manager IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT m.name INTO v_metodo FROM operation_methods m WHERE m.id = linha.method_id;
  v_lucro := linha.return_amount - linha.invested_amount;

  IF TG_OP = 'INSERT' THEN
    v_kind := 'op_create';
    v_title := CASE WHEN v_lucro >= 0
                    THEN v_nome || ' lucrou ' || fmt_brl_sinal(v_lucro) || ' 💚'
                    ELSE v_nome || ' teve Red de ' || fmt_brl_sinal(v_lucro) || ' 🟠' END;
    v_body := COALESCE(v_metodo, 'Operação') || ' • investiu ' || fmt_brl(linha.invested_amount);
  ELSIF TG_OP = 'UPDATE' THEN
    v_kind := 'op_update';
    v_lucro_antes := OLD.return_amount - OLD.invested_amount;
    v_title := v_nome || ' editou uma operação ✏️';
    v_body := fmt_brl_sinal(v_lucro_antes) || ' → ' || fmt_brl_sinal(v_lucro) || ' • ' || COALESCE(v_metodo, 'Operação');
  ELSE
    v_kind := 'op_delete';
    v_title := v_nome || ' apagou uma operação 🗑️';
    v_body := 'Era ' || fmt_brl_sinal(v_lucro) || ' • ' || COALESCE(v_metodo, 'Operação');
  END IF;

  INSERT INTO team_activity (manager_id, operator_id, kind, source_id, amount, previous_amount, operator_name, method_name, title, body)
  VALUES (v_manager, linha.user_id, v_kind, linha.id, v_lucro, v_lucro_antes, v_nome, v_metodo, v_title, v_body);

  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- Se o histórico falhar, a operação do usuário NÃO pode ser perdida: só registra o aviso no log.
  RAISE WARNING 'registrar_atividade_operacao falhou: %', SQLERRM;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS team_activity_operations ON public.operations;
CREATE TRIGGER team_activity_operations
AFTER INSERT OR UPDATE OR DELETE ON public.operations
FOR EACH ROW EXECUTE FUNCTION public.registrar_atividade_operacao();

-- ---------------------------------------------------------------------
-- Gatilho dos LANÇAMENTOS de cooperação/CPA (criação e atualização)
-- Cada mudança de valor de uma cooperação grava uma linha em cooperation_changes;
-- a descrição começa com "Criação" quando é nova.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.registrar_atividade_coop_lancamento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_manager uuid;
  v_nome text;
  v_coop_nome text;
  v_rotulo text;
  v_kind text;
  v_title text;
BEGIN
  SELECT tm.manager_id, COALESCE(NULLIF(tm.nickname, ''), p.full_name, 'Operador')
    INTO v_manager, v_nome
  FROM team_members tm
  LEFT JOIN profiles p ON p.id = tm.operator_id
  WHERE tm.operator_id = NEW.user_id
  LIMIT 1;

  IF v_manager IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(NULLIF(c.name, ''), 'Sem nome'), CASE WHEN c.type = 'cpa' THEN 'CPA' ELSE 'Cooperação' END
    INTO v_coop_nome, v_rotulo
  FROM cooperations c WHERE c.id = NEW.cooperation_id;

  v_rotulo := COALESCE(v_rotulo, 'Cooperação');

  IF COALESCE(NEW.description, '') ILIKE 'Criação%' THEN
    v_kind := 'coop_create';
    v_title := v_nome || ' registrou ' || v_rotulo || ' ' || fmt_brl_sinal(NEW.delta) || ' 💰';
  ELSE
    v_kind := 'coop_update';
    v_title := v_nome || ' atualizou ' || v_rotulo || ' ' || fmt_brl_sinal(NEW.delta) || ' 📈';
  END IF;

  INSERT INTO team_activity (manager_id, operator_id, kind, source_id, amount, operator_name, method_name, title, body)
  VALUES (v_manager, NEW.user_id, v_kind, NEW.cooperation_id, NEW.delta, v_nome, v_coop_nome, v_title,
          COALESCE(v_coop_nome, '') || ' • total ' || fmt_brl(NEW.new_total));

  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'registrar_atividade_coop_lancamento falhou: %', SQLERRM;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS team_activity_coop_changes ON public.cooperation_changes;
CREATE TRIGGER team_activity_coop_changes
AFTER INSERT ON public.cooperation_changes
FOR EACH ROW EXECUTE FUNCTION public.registrar_atividade_coop_lancamento();

-- ---------------------------------------------------------------------
-- Gatilho da EXCLUSÃO de uma cooperação/CPA
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.registrar_atividade_coop_exclusao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_manager uuid;
  v_nome text;
  v_rotulo text;
BEGIN
  SELECT tm.manager_id, COALESCE(NULLIF(tm.nickname, ''), p.full_name, 'Operador')
    INTO v_manager, v_nome
  FROM team_members tm
  LEFT JOIN profiles p ON p.id = tm.operator_id
  WHERE tm.operator_id = OLD.user_id
  LIMIT 1;

  IF v_manager IS NULL THEN
    RETURN NULL;
  END IF;

  v_rotulo := CASE WHEN OLD.type = 'cpa' THEN 'CPA' ELSE 'Cooperação' END;

  INSERT INTO team_activity (manager_id, operator_id, kind, source_id, amount, operator_name, method_name, title, body)
  VALUES (v_manager, OLD.user_id, 'coop_delete', OLD.id, COALESCE(OLD.total, 0), v_nome, OLD.name,
          v_nome || ' apagou uma ' || v_rotulo || ' 🗑️',
          COALESCE(NULLIF(OLD.name, ''), 'Sem nome') || ' • total era ' || fmt_brl(OLD.total));

  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'registrar_atividade_coop_exclusao falhou: %', SQLERRM;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS team_activity_coop_delete ON public.cooperations;
CREATE TRIGGER team_activity_coop_delete
AFTER DELETE ON public.cooperations
FOR EACH ROW EXECUTE FUNCTION public.registrar_atividade_coop_exclusao();

-- ---------------------------------------------------------------------
-- 2) Push: cada linha nova do histórico chama a função notify-team-manager
-- ---------------------------------------------------------------------

-- Confere a senha que as funções do servidor recebem.
-- Só a chave de serviço (usada dentro das funções do servidor) pode chamar.
CREATE OR REPLACE FUNCTION public.verificar_segredo_notificacao(p_segredo text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM vault.decrypted_secrets
    WHERE name = 'team_notify_secret' AND decrypted_secret = p_segredo
  )
$$;
REVOKE EXECUTE ON FUNCTION public.verificar_segredo_notificacao(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verificar_segredo_notificacao(text) TO service_role;

-- Chama uma função do servidor levando a senha. Usada pelo gatilho e pelo resumo diário.
CREATE OR REPLACE FUNCTION public.chamar_funcao_notificacao(p_funcao text, p_corpo jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_segredo text;
BEGIN
  SELECT decrypted_secret INTO v_segredo FROM vault.decrypted_secrets WHERE name = 'team_notify_secret';
  IF v_segredo IS NULL THEN
    RAISE WARNING 'Senha team_notify_secret não encontrada no cofre; push não enviado';
    RETURN;
  END IF;

  -- net.http_post não espera a resposta: a operação do usuário não fica mais lenta.
  PERFORM net.http_post(
    url := 'https://jcwpzgbaoytqulffkicc.supabase.co/functions/v1/' || p_funcao,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', v_segredo),
    body := p_corpo
  );
END;
$$;
REVOKE EXECUTE ON FUNCTION public.chamar_funcao_notificacao(text, jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.enviar_push_atividade()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.chamar_funcao_notificacao('notify-team-manager', jsonb_build_object('activity_id', NEW.id));
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'enviar_push_atividade falhou: %', SQLERRM;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS team_activity_push ON public.team_activity;
CREATE TRIGGER team_activity_push
AFTER INSERT ON public.team_activity
FOR EACH ROW EXECUTE FUNCTION public.enviar_push_atividade();

-- Funções de gatilho não devem ser chamadas por ninguém diretamente.
REVOKE EXECUTE ON FUNCTION public.registrar_atividade_operacao() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.registrar_atividade_coop_lancamento() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.registrar_atividade_coop_exclusao() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enviar_push_atividade() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------
-- 3) Tempo real: liga as tabelas que o app escuta
-- ---------------------------------------------------------------------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['operations', 'cooperation_changes', 'cooperations', 'expenses', 'team_activity'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END $$;
