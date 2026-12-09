// Função chamada PELO APP para mandar um push ao próprio usuário
// (ex.: "Green na conta" ao salvar operação, e o botão "testar notificação").
// Regra: a pessoa só pode mandar para si mesma; admin pode mandar para qualquer um.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { enviarPushParaUsuario } from "../_shared/push.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const responder = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

interface PushPayload {
  user_id: string;
  title: string;
  body: string;
  url?: string;
  tag?: string;
  vibrate?: number[];
  silent?: boolean;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Confere quem está chamando pelo login (token) que veio no cabeçalho.
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return responder({ error: "Unauthorized" }, 401);

    const supabaseAuth = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: { user }, error: userError } = await supabaseAuth.auth.getUser();
    if (userError || !user) return responder({ error: "Unauthorized" }, 401);

    const payload: PushPayload = await req.json();
    if (!payload.user_id || !payload.title || !payload.body) {
      return responder({ error: "user_id, title and body are required" }, 400);
    }

    // Pode mandar para si mesmo; para outra pessoa, só se for admin.
    let allowed = user.id === payload.user_id;
    if (!allowed) {
      const { data: roleData } = await supabaseAuth
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .maybeSingle();
      allowed = !!roleData;
    }
    if (!allowed) return responder({ error: "Forbidden" }, 403);

    // Cliente com a chave de serviço para ler as inscrições e apagar as que morreram.
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    // Older installed PWAs still calculate this alert locally until updated.
    // Once the completion table is present, only the database event sends it.
    if (payload.tag === `goal_achieved-${payload.user_id}`) {
      const { error: completionError } = await admin.from("goal_push_completions").select("id").limit(0);
      if (!completionError) return responder({ sent: 0, message: "Goal notification handled by the database" });
    }

    const resultado = await enviarPushParaUsuario(admin, payload.user_id, {
      title: payload.title,
      body: payload.body,
      url: payload.url,
      tag: payload.tag,
      vibrate: payload.vibrate,
      silent: payload.silent,
    });

    if (resultado.total === 0) return responder({ sent: 0, message: "No subscriptions" });
    return responder(resultado);
  } catch (err) {
    console.error("Unexpected error:", err);
    return responder({ error: (err as Error).message }, 500);
  }
});
