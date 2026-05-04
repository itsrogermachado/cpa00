import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7"
import webpush from "https://esm.sh/web-push@3.6.7"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const payload = await req.json()
    const { record, type } = payload

    if (type !== 'new_operation' && type !== 'new_cooperation') {
      return new Response(JSON.stringify({ message: 'Ignored type' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      })
    }

    // 1. Target the specific manager (team owner)
    const { manager_id, type: payloadType } = payload
    console.log(`Notification request: type=${payloadType}, manager_id=${manager_id}, operator_id=${record.user_id}`);

    if (!manager_id) {
      console.error('No manager_id provided in payload');
      return new Response(JSON.stringify({ message: 'No manager_id provided' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      })
    }

    // 2. Get push subscriptions for this specific manager
    const { data: subscriptions, error: subError } = await supabaseClient
      .from('push_subscriptions')
      .select('*')
      .eq('user_id', manager_id)

    if (subError || !subscriptions || subscriptions.length === 0) {
      console.log(`No push subscriptions found for manager: ${manager_id}`)
      return new Response(JSON.stringify({ message: 'No subscriptions found for target manager' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      })
    }

    // 3. Get operator name
    const { data: operatorProfile } = await supabaseClient
      .from('profiles')
      .select('full_name')
      .eq('id', record.user_id)
      .single()

    const operatorName = operatorProfile?.full_name || 'Um operador'
    
    let title = '🚀 Nova Operação Registrada!'
    let body = ''
    
    if (type === 'new_operation') {
      const profit = Number(record.return_amount) - Number(record.invested_amount)
      const profitFormatted = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(profit)
      body = `${operatorName} acabou de registrar uma operação com lucro de ${profitFormatted}.`
    } else {
      const typeLabel = record.type === 'cpa' ? 'CPA' : 'Cooperação'
      const totalFormatted = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(record.total)
      title = `🤝 Novo ${typeLabel} Registrado!`
      body = `${operatorName} registrou ${record.name || 'um novo item'} com valor de ${totalFormatted}.`
    }

    // 4. Configure Web Push
    const vapidPublicKey = (Deno.env.get('VAPID_PUBLIC_KEY') ?? '')
      .trim()
      .replace(/^VAPID_PUBLIC_KEY\s*=\s*/i, '') // Remove key name if present
      .replace(/^"|"$/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    
    const vapidPrivateKey = (Deno.env.get('VAPID_PRIVATE_KEY') ?? '')
      .trim()
      .replace(/^VAPID_PRIVATE_KEY\s*=\s*/i, '') // Remove key name if present
      .replace(/^"|"$/g, '');

    console.log(`VAPID Public Key length: ${vapidPublicKey.length}`);
    if (vapidPublicKey.length > 0) {
      console.log(`VAPID Public Key starts with: ${vapidPublicKey.substring(0, 5)}...`);
    }
    
    try {
      webpush.setVapidDetails(
        'mailto:admin@00cpa.com',
        vapidPublicKey,
        vapidPrivateKey
      )
    } catch (vapidError) {
      console.error('VAPID Config Error:', vapidError);
      return new Response(JSON.stringify({ error: `VAPID configuration failed: ${vapidError.message}` }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      })
    }

    const notificationPayload = JSON.stringify({
      title,
      body,
      icon: '/pwa-192x192.png',
      badge: '/favicon.ico',
      data: {
        url: '/dashboard'
      }
    })

    // 5. Send notifications to all devices
    const pushPromises = subscriptions.map(sub => {
      const pushSubscription = {
        endpoint: sub.endpoint,
        keys: {
          auth: sub.auth_key,
          p256dh: sub.p256dh_key
        }
      }
      return webpush.sendNotification(pushSubscription, notificationPayload)
        .catch(err => console.error(`Error sending to device ${sub.id}:`, err))
    })

    await Promise.all(pushPromises)
    
    console.log(`Sent notifications to ${subscriptions.length} devices for manager: ${manager_id}`)
    
    return new Response(JSON.stringify({ 
      message: `Notification triggered for ${subscriptions.length} devices`,
      debug: notificationPayload 
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    })
  }
})
