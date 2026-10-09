import { supabase } from '@/integrations/supabase/client';

// Desliga as notificações DESTE aparelho para a conta que está saindo.
// Chamado no "Sair": apaga o registro no banco (precisa estar logado ainda, por isso vem antes do logout)
// e cancela a inscrição no navegador. Sem isso, o celular continuava recebendo alertas da conta antiga.
// Nunca trava o logout: qualquer erro aqui é só registrado.
export async function cancelarPushDoAparelho(): Promise<void> {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe();
  } catch (e) {
    console.warn('[push] failed to clean subscription on sign out', e);
  }
}
