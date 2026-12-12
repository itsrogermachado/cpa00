// Envio de notificação push (Web Push) para todos os aparelhos de um usuário.
// Usado pelas funções send-push-notification, notify-team-manager e team-daily-summary,
// para a regra de envio e de limpeza ficar num lugar só.
import webpush from "npm:web-push@3.6.7";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

export interface MensagemPush {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  vibrate?: number[];
  silent?: boolean;
}

// Configura as chaves VAPID (a "identidade" do nosso servidor para os serviços de push).
// Faz só uma vez por execução da função.
let vapidConfigurado = false;
function configurarVapid() {
  if (vapidConfigurado) return;
  webpush.setVapidDetails(
    Deno.env.get("VAPID_SUBJECT") || "mailto:contato@novaeramtds.com",
    Deno.env.get("VAPID_PUBLIC_KEY")!,
    Deno.env.get("VAPID_PRIVATE_KEY")!,
  );
  vapidConfigurado = true;
}

// Manda a mensagem para cada aparelho inscrito do usuário.
// `admin` precisa ser o cliente com a chave de serviço (lê as inscrições de qualquer usuário).
// Devolve quantos aparelhos receberam, quantas inscrições mortas foram apagadas e o total.
export async function enviarPushParaUsuario(
  admin: SupabaseClient,
  userId: string,
  msg: MensagemPush,
  delivered?: Set<string>,
): Promise<{ sent: number; removed: number; total: number }> {
  const { data: subs, error } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId);

  if (error) throw new Error(`Falha ao ler inscrições: ${error.message}`);
  if (!subs || subs.length === 0) return { sent: 0, removed: 0, total: 0 };

  configurarVapid();

  const payload = JSON.stringify({
    title: msg.title,
    body: msg.body,
    url: msg.url || "/dashboard",
    tag: msg.tag || "nova-era-notification",
    vibrate: msg.vibrate,
    silent: msg.silent,
  });

  let sent = 0;
  let removed = 0;

  await Promise.all(
    subs.map(async (sub) => {
      if (delivered?.has(sub.id)) return;
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload,
        );
        delivered?.add(sub.id);
        sent++;
      } catch (err) {
        const statusCode = (err as { statusCode?: number }).statusCode;
        console.error("Push send error:", statusCode, (err as Error).message);
        // 404 e 410 = o aparelho cancelou a inscrição ou ela expirou: apaga para não tentar de novo.
        // Outros erros (400, 403, 5xx) podem ser passageiros ou problema nosso: mantém a inscrição.
        if (statusCode === 410 || statusCode === 404) {
          await admin.from("push_subscriptions").delete().eq("id", sub.id);
          delivered?.add(sub.id);
          removed++;
        }
      }
    }),
  );

  if (delivered && subs.some(sub => !delivered.has(sub.id))) {
    throw new Error("Entrega de meta pendente");
  }
  return { sent, removed, total: subs.length };
}

// Confere a senha que o banco manda no cabeçalho x-notify-secret.
// A comparação é feita no próprio banco (função verificar_segredo_notificacao),
// onde a senha fica guardada no cofre.
export async function senhaDoBancoConfere(admin: SupabaseClient, req: Request): Promise<boolean> {
  const segredo = req.headers.get("x-notify-secret");
  if (!segredo) return false;
  const { data, error } = await admin.rpc("verificar_segredo_notificacao", { p_segredo: segredo });
  if (error) {
    console.error("Falha ao conferir a senha:", error.message);
    return false;
  }
  return data === true;
}

// Lê uma opção de notificação do perfil; se a pessoa nunca mexeu, vale "ligado".
export function opcaoLigada(settings: unknown, chave: string): boolean {
  const valor = (settings as Record<string, unknown> | null)?.[chave];
  return valor !== false;
}
