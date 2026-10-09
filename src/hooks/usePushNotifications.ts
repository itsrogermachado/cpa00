import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

const ASKED_KEY = 'push_permission_asked';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const output = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) output[i] = rawData.charCodeAt(i);
  return output;
}

export function usePushNotifications() {
  const { user } = useAuth();
  const [isSupported, setIsSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const supported =
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window;
    setIsSupported(supported);
    if (supported) setPermission(Notification.permission);
  }, []);

  useEffect(() => {
    if (!isSupported || !user) return;
    (async () => {
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        setIsSubscribed(!!sub);
      } catch (e) {
        console.warn('[push] failed to check subscription', e);
      }
    })();
  }, [isSupported, user]);

  const subscribe = useCallback(async (): Promise<boolean> => {
    if (!isSupported || !user) return false;
    setIsLoading(true);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);
      localStorage.setItem(ASKED_KEY, '1');

      if (perm !== 'granted') return false;

      const { data: vapidData, error: vapidError } = await supabase.functions.invoke(
        'get-vapid-public-key',
        { method: 'GET' }
      );
      
      if (vapidError || !vapidData?.publicKey) {
        console.error('[push] failed to get VAPID key', vapidError);
        return false;
      }

      const reg = await navigator.serviceWorker.ready;
      const appServerKey = urlBase64ToUint8Array(vapidData.publicKey);
      let sub = await reg.pushManager.getSubscription();

      if (sub) {
        const existingKey = sub.options?.applicationServerKey;
        const sameKey =
          existingKey &&
          new Uint8Array(existingKey as ArrayBuffer).every((b, i) => b === appServerKey[i]) &&
          (existingKey as ArrayBuffer).byteLength === appServerKey.byteLength;
        if (!sameKey) {
          try {
            await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
          } catch {
            // Se não conseguir apagar o registro antigo, segue mesmo assim: ele morre sozinho no próximo envio.
          }
          await sub.unsubscribe();
          sub = null;
        }
      }

      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appServerKey.buffer as ArrayBuffer,
        });
      }

      const json = sub.toJSON();
      const endpoint = sub.endpoint;
      const p256dh = json.keys?.p256dh;
      const auth = json.keys?.auth;
      
      if (!p256dh || !auth) {
        console.error('[push] missing keys in subscription');
        return false;
      }

      // Salva a inscrição deste aparelho no banco, em nome do usuário logado.
      const salvar = (s: PushSubscription) => {
        const k = s.toJSON().keys;
        return supabase.from('push_subscriptions').upsert(
          {
            user_id: user.id,
            endpoint: s.endpoint,
            p256dh: k?.p256dh ?? p256dh,
            auth: k?.auth ?? auth,
            user_agent: navigator.userAgent,
          },
          { onConflict: 'endpoint' }
        );
      };

      let { error: upsertError } = await salvar(sub);

      // Falhou? O caso comum é este aparelho ainda estar registrado em nome de OUTRA conta
      // (alguém usou o celular antes e não saiu direito). A regra do banco não deixa
      // "roubar" o registro de outra pessoa, então cancelamos a inscrição do navegador
      // e criamos uma nova, que ganha um endereço novo, só desta conta.
      if (upsertError) {
        console.warn('[push] subscription save failed, renewing subscription', upsertError);
        await sub.unsubscribe();
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appServerKey.buffer as ArrayBuffer,
        });
        ({ error: upsertError } = await salvar(sub));
      }

      if (upsertError) {
        console.error('[push] failed to save subscription', upsertError);
        return false;
      }

      setIsSubscribed(true);
      return true;
    } catch (e) {
      console.error('[push] subscribe error', e);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [isSupported, user]);

  const unsubscribe = useCallback(async () => {
    if (!isSupported) return;
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
        await sub.unsubscribe();
      }
      setIsSubscribed(false);
    } catch (e) {
      console.error('[push] unsubscribe error', e);
    }
  }, [isSupported]);

  const dismissPrompt = useCallback(() => {
    localStorage.setItem(ASKED_KEY, '1');
  }, []);

  const hasBeenAsked = typeof window !== 'undefined' && localStorage.getItem(ASKED_KEY) === '1';

  return {
    isSupported,
    permission,
    isSubscribed,
    isLoading,
    hasBeenAsked,
    subscribe,
    unsubscribe,
    dismissPrompt,
  };
}
