// Função chamada PELO BANCO toda vez que entra uma linha nova no histórico do time
// (team_activity). Ela manda o push para o celular do gestor daquele operador.
//
// Proteção: só aceita chamadas com a senha do cofre do banco no cabeçalho x-notify-secret.
// Quem chama de fora sem a senha recebe 401.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { fixedNotification, notificationAccounts, notificationMoney, notificationResult } from "../_shared/notification-format.ts";
import { enviarPushParaUsuario, opcaoLigada, senhaDoBancoConfere } from "../_shared/push.ts";

// Resposta JSON simples.
const responder = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return responder({ error: "Method not allowed" }, 405);

  // Cliente com a chave de serviço: lê o histórico, o perfil do gestor e as inscrições.
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  if (!(await senhaDoBancoConfere(admin, req))) {
    return responder({ error: "Unauthorized" }, 401);
  }

  try {
    const { activity_id, goal_completion_id } = await req.json();
    if (goal_completion_id) {
      const { data: goal, error } = await admin
        .from("goal_push_completions")
        .select("id, operator_id, goal_name, result, processed_at, delivered_devices")
        .eq("id", goal_completion_id)
        .maybeSingle();
      if (error) throw error;
      if (!goal) return responder({ error: "Conclusão não encontrada" }, 404);

      if (goal.processed_at) return responder({ sent: 0, failed: 0 });
      const delivered = new Set<string>(goal.delivered_devices ?? []);
      const [{ data: operator, error: operatorError }, { data: memberships, error: membershipError }] =
        await Promise.all([
          admin.from("profiles").select("full_name, notification_settings").eq("id", goal.operator_id).maybeSingle(),
          admin.from("team_members").select("manager_id, nickname").eq("operator_id", goal.operator_id),
        ]);
      if (operatorError) throw operatorError;
      if (membershipError) throw membershipError;

      const settings = operator?.notification_settings?.avisos?.goal_achieved;
      const operatorName = operator?.full_name || "Operador";
      const payload = (actor: string) => ({
        ...fixedNotification(actor, goal.goal_name, "Meta concluída", notificationResult(Number(goal.result))),
        tag: `goal-${goal.id}`,
      });
      const managers = new Map((memberships ?? [])
        .filter(membership => membership.manager_id !== goal.operator_id)
        .map(membership => [membership.manager_id, membership.nickname] as const));
      const deliveries = [...managers].map(async ([managerId, nickname]) => {
        const { data: manager, error: managerError } = await admin
          .from("profiles").select("notification_settings").eq("id", managerId).maybeSingle();
        if (managerError) throw managerError;
        if (!opcaoLigada(manager?.notification_settings, "team_alerts")) return;
        return enviarPushParaUsuario(admin, managerId, {
          ...payload(nickname || operatorName), url: "/dashboard?tab=team",
        }, delivered);
      });
      if (settings?.ligado !== false) {
        deliveries.push(enviarPushParaUsuario(admin, goal.operator_id, {
          ...payload(operatorName), url: "/dashboard", silent: settings?.sem_som === true,
        }, delivered));
      }
      const results = await Promise.allSettled(deliveries);
      const failed = results.filter(result => result.status === "rejected").length;
      const { error: ackError } = await admin.from("goal_push_completions").update({
        delivered_devices: [...delivered],
        ...(failed === 0 ? { processed_at: new Date().toISOString() } : {}),
      }).eq("id", goal.id);
      if (ackError) throw ackError;
      return responder({
        sent: results.reduce((sum, result) => sum + (result.status === "fulfilled" ? result.value?.sent ?? 0 : 0), 0),
        failed,
      });
    }

    if (!activity_id) return responder({ error: "activity_id é obrigatório" }, 400);

    // Includes structured details on the new schema and supports queued legacy rows.
    const { data: atividade, error } = await admin
      .from("team_activity")
      .select("*")
      .eq("id", activity_id)
      .maybeSingle();

    if (error) throw error;
    if (!atividade) return responder({ error: "Atividade não encontrada" }, 404);

    const { data: membership, error: membershipError } = await admin
      .from("team_members").select("manager_id")
      .eq("operator_id", atividade.operator_id).eq("manager_id", atividade.manager_id).limit(1).maybeSingle();
    if (membershipError) throw membershipError;
    if (!membership || atividade.manager_id === atividade.operator_id) return responder({ sent: 0 });

    // Respeita os botões do Perfil do gestor:
    // - "alertas do time" vale para operações e cooperações novas;
    // - "alertas de edição/exclusão" vale para edições e exclusões.
    const { data: gestor, error: gestorError } = await admin
      .from("profiles")
      .select("notification_settings")
      .eq("id", atividade.manager_id)
      .maybeSingle();

    if (gestorError) throw gestorError;
    const ehEdicaoOuExclusao = /_(update|delete)$/.test(atividade.kind);
    const chave = ehEdicaoOuExclusao ? "team_edit_alerts" : "team_alerts";
    if (!opcaoLigada(gestor?.notification_settings, chave)) {
      return responder({ sent: 0, skipped: `desligado pelo gestor (${chave})` });
    }

    const details = atividade.notification_details;
    const value = Number(details?.result ?? 0);
    const financialResult = atividade.kind.startsWith("op_") && !atividade.kind.startsWith("op_expense_")
      || atividade.kind.startsWith("coop_");
    const amount = financialResult ? notificationResult(value)
      : atividade.kind.startsWith("goal_") ? `Objetivo: ${notificationMoney(value)}` : notificationMoney(value);
    const copy = details
      ? fixedNotification(atividade.operator_name || "Operador", atividade.method_name || "Registro",
        details.action, notificationAccounts(details.accounts ?? undefined), amount)
      : { title: atividade.title, body: atividade.body };
    const resultado = await enviarPushParaUsuario(admin, atividade.manager_id, {
      ...copy,
      // Ao tocar na notificação, abre o painel direto na aba Meu Time.
      url: "/dashboard?tab=team",
      // Uma "etiqueta" por atividade: duas ações seguidas não se sobrescrevem no celular.
      tag: `team-${atividade.id}`,
      vibrate: [120, 60, 120],
    });

    return responder(resultado);
  } catch (err) {
    console.error("notify-team-manager error:", err);
    return responder({ error: (err as Error).message }, 500);
  }
});
