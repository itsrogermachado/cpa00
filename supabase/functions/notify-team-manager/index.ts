// Função chamada PELO BANCO toda vez que entra uma linha nova no histórico do time
// (team_activity). Ela manda o push para o celular do gestor daquele operador.
//
// Proteção: só aceita chamadas com a senha do cofre do banco no cabeçalho x-notify-secret.
// Quem chama de fora sem a senha recebe 401.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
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
    const { activity_id } = await req.json();
    if (!activity_id) return responder({ error: "activity_id é obrigatório" }, 400);

    // A linha do histórico já traz a frase pronta (montada no banco).
    const { data: atividade, error } = await admin
      .from("team_activity")
      .select("id, manager_id, kind, title, body")
      .eq("id", activity_id)
      .maybeSingle();

    if (error) throw error;
    if (!atividade) return responder({ error: "Atividade não encontrada" }, 404);

    // Respeita os botões do Perfil do gestor:
    // - "alertas do time" vale para operações e cooperações novas;
    // - "alertas de edição/exclusão" vale para edições e exclusões.
    const { data: gestor } = await admin
      .from("profiles")
      .select("notification_settings")
      .eq("id", atividade.manager_id)
      .maybeSingle();

    const ehEdicaoOuExclusao = /_(update|delete)$/.test(atividade.kind);
    const chave = ehEdicaoOuExclusao ? "team_edit_alerts" : "team_alerts";
    if (!opcaoLigada(gestor?.notification_settings, chave)) {
      return responder({ sent: 0, skipped: `desligado pelo gestor (${chave})` });
    }

    const resultado = await enviarPushParaUsuario(admin, atividade.manager_id, {
      title: atividade.title,
      body: atividade.body,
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
