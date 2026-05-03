import { supabase } from "@/integrations/supabase/client";

const VAPID_PUBLIC_KEY = "BHo_X-ZgX7W8U7zH_X_qQ-X_X_qQ-X_X_qQ-X_X_qQ-X_X_qQ-X_X_qQ-X_X_qQ-X_X_qQ"; // This should ideally come from env

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function subscribeUserToPush() {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      throw new Error('Notificações Push não são suportadas neste navegador.');
    }

    const registration = await navigator.serviceWorker.ready;
    
    // Check if permission is already granted
    let permission = Notification.permission;
    if (permission !== 'granted') {
      try {
        permission = await Notification.requestPermission();
      } catch (e) {
        // Fallback for older browsers
        permission = await new Promise((resolve) => {
          Notification.requestPermission(resolve);
        });
      }
    }

    if (permission !== 'granted') {
      throw new Error('Permissão de notificação negada.');
    }

    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
    });

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Usuário não autenticado.');

    const subJson = subscription.toJSON();
    
    // Save to database
    const { error } = await supabase
      .from('push_subscriptions')
      .upsert({
        user_id: user.id,
        endpoint: subscription.endpoint,
        auth_key: subJson.keys?.auth || '',
        p256dh_key: subJson.keys?.p256dh || '',
      }, {
        onConflict: 'user_id, endpoint'
      });

    if (error) throw error;

    return true;
  } catch (error) {
    console.error('Error subscribing to push:', error);
    throw error;
  }
}

export async function getPushSubscriptionStatus() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return 'unsupported';
  }
  
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  
  if (subscription) return 'subscribed';
  if (Notification.permission === 'denied') return 'denied';
  return 'prompt';
}
