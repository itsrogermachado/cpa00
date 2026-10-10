import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
 import { useProfile } from '@/hooks/useProfile';
import { avisoLigado, buildNotificationPayload, NotifCtx, NotifEvent, NotificationSettings } from '@/lib/notificationCopy';

/**
 * Fire-and-forget push notification helper.
 * Usage:
 *   const notify = usePushNotify();
 *   notify('op_profit', { methodName, profit, dailyTotal, streak });
 */
export function usePushNotify() {
  const { user } = useAuth();
   const { profile } = useProfile();

  return useCallback(
    (event: NotifEvent, ctx: NotifCtx) => {
      if (!user) return;
      // A pessoa desligou este tipo de aviso no Perfil: não envia.
      if (!avisoLigado(profile?.notification_settings as NotificationSettings | null, event)) return;
      try {
         const payload = buildNotificationPayload(
           event, 
           ctx, 
           user.id, 
           profile?.notification_settings as unknown as NotificationSettings
         );
        supabase.functions
          .invoke('send-push-notification', {
            body: {
              user_id: user.id,
              title: payload.title,
              body: payload.body,
              url: payload.url,
              tag: payload.tag,
              silent: payload.silent,
              vibrate: payload.vibrate,
            },
          })
          .catch((err) => console.warn('[push] notify failed', event, err));
      } catch (e) {
        console.warn('[push] notify skipped', event, e);
      }
    },
    [user, profile?.notification_settings],
  );
}