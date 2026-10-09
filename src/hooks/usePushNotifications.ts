import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

const ASKED_KEY = 'push_permission_asked';

// Cada tentativa informa se funcionou e, se falhou, em qual etapa e por quê.
export type PushSubscriptionResult = { ok: boolean; motivo?: string };
type PushPreparation =
  | { ok: true; reg: ServiceWorkerRegistration; appServerKey: Uint8Array; isSubscribed: boolean }
  | { ok: false; motivo: string };

// O aviso e a página podem montar juntos. Compartilham a preparação em andamento
// para não cancelar a mesma inscrição antiga duas vezes; a próxima montagem confere tudo de novo.
let preparationInFlight: Promise<PushPreparation> | null = null;

// Mantém o nome do erro do navegador e o código do banco no texto que aparece na tela.
function pushFailure(etapa: string, error: unknown): { ok: false; motivo: string } {
  const detail = error as { name?: string; code?: string; message?: string } | null;
  const message = typeof error === 'string' ? error : detail?.message || 'Erro sem mensagem.';
  // DOMException também tem um código numérico antigo; o nome (AbortError etc.) explica melhor a falha.
  const code = typeof detail?.code === 'string' ? detail.code : detail?.name;
  console.error('[push]', etapa, error);
  return { ok: false, motivo: `${etapa}: ${code ? `${code} — ` : ''}${message}` };
}

// Converte a chave pública recebida do servidor para o formato usado pelo navegador.
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const output = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) output[i] = rawData.charCodeAt(i);
  return output;
}

// Busca a chave, espera o app ficar pronto e limpa uma chave antiga ANTES do toque.
// A espera pelo app tem limite: se ele não ativar, a pessoa recebe um motivo em vez de ficar esperando.
function preparePush(): Promise<PushPreparation> {
  if (preparationInFlight) return preparationInFlight;
  preparationInFlight = (async (): Promise<PushPreparation> => {
    let etapa = 'Chave de notificações (get-vapid-public-key)';
    try {
      const { data, error, response } = await supabase.functions.invoke('get-vapid-public-key', {
        method: 'GET',
        timeout: 15000,
      });
      if (error) {
        // Quando o servidor explica a falha (por exemplo, secret ausente), mostra essa resposta também.
        const body = response ? await response.clone().text() : '';
        return pushFailure(etapa, `${error.message}${response ? ` (HTTP ${response.status})` : ''}${body ? ` — ${body}` : ''}`);
      }
      if (typeof data?.publicKey !== 'string' || !data.publicKey) {
        return pushFailure(etapa, 'O servidor não retornou publicKey.');
      }
      const appServerKey = urlBase64ToUint8Array(data.publicKey);
      if (appServerKey.length !== 65 || appServerKey[0] !== 4) {
        return pushFailure(etapa, 'A chave pública recebida tem formato inválido.');
      }

      etapa = 'Preparação do app (service worker)';
      let timer: ReturnType<typeof setTimeout>;
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('O app não ficou pronto em 15 segundos. Feche e abra o app e tente novamente.')), 15000);
      });
      let reg: ServiceWorkerRegistration;
      try {
        reg = await Promise.race([navigator.serviceWorker.ready, timeout]);
      } finally {
        clearTimeout(timer);
      }

      etapa = 'Consulta da inscrição existente';
      let sub = await reg.pushManager.getSubscription();
      const existingKey: ArrayBuffer | ArrayBufferView | null = sub?.options?.applicationServerKey ?? null;
      if (sub && existingKey) {
        // Só considera a chave diferente quando o navegador realmente a expõe.
        // Alguns navegadores retornam uma visão dos bytes; outros retornam o bloco inteiro.
        const bytes = ArrayBuffer.isView(existingKey)
          ? new Uint8Array(existingKey.buffer, existingKey.byteOffset, existingKey.byteLength)
          : new Uint8Array(existingKey);
        const sameKey = bytes.length === appServerKey.length && bytes.every((b, i) => b === appServerKey[i]);
        if (!sameKey) {
          etapa = 'Limpeza da inscrição com chave antiga';
          const { error: deleteError } = await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
          // A regra do banco pode impedir apagar a linha de outra conta; ainda podemos cancelar no aparelho.
          if (deleteError) console.warn('[push] failed to delete old subscription', deleteError);
          if (!await sub.unsubscribe()) throw new Error('O navegador não conseguiu cancelar a inscrição antiga.');
          sub = null;
        }
      }
      return { ok: true, reg, appServerKey, isSubscribed: !!sub };
    } catch (error) {
      return pushFailure(etapa, error);
    }
  })().finally(() => { preparationInFlight = null; });
  return preparationInFlight;
}

export function usePushNotifications() {
  const { user } = useAuth();
  const [isSupported, setIsSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  // Guarda os dados prontos sem precisar buscar nada na rede durante o clique.
  const prepared = useRef<PushPreparation | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [preparationAttempt, setPreparationAttempt] = useState(0);

  // Só oferece ativação quando o navegador expõe todos os recursos de notificações.
  useEffect(() => {
    const supported =
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window;
    setIsSupported(supported);
    if (supported) setPermission(Notification.permission);
  }, []);

  // Começa a preparação assim que o aviso ou a página monta. Ignora o resultado se a conta mudar.
  useEffect(() => {
    prepared.current = null;
    setIsSubscribed(false);
    setIsPreparing(false);
    if (!isSupported || !user) return;
    let active = true;
    setIsPreparing(true);
    preparePush().then((result) => {
      if (!active) return;
      prepared.current = result;
      setIsSubscribed(result.ok && result.isSubscribed);
      setIsPreparing(false);
    });
    return () => { active = false; };
  }, [isSupported, user, preparationAttempt]);

  // O clique só pede permissão e inscreve. Busca da chave, consulta e limpeza já terminaram antes.
  const subscribe = useCallback(async (): Promise<PushSubscriptionResult> => {
    if (!isSupported) return pushFailure('Suporte do navegador', 'Abra o app instalado na Tela de Início em um navegador com suporte a notificações.');
    if (!user) return pushFailure('Conta', 'Entre na sua conta antes de ativar as notificações.');
    const preparation = prepared.current;
    if (!preparation || preparation.ok === false) {
      // Uma falha de rede pode ser passageira. Prepara outra tentativa, mas exige um novo toque depois.
      if (preparation?.ok === false) setPreparationAttempt((attempt) => attempt + 1);
      return preparation || pushFailure('Preparação', 'As notificações ainda estão sendo preparadas. Aguarde e toque em Ativar de novo.');
    }
    const { reg, appServerKey } = preparation;
    let etapa = 'Permissão do navegador';
    setIsLoading(true);
    try {
      // Se a permissão já foi concedida, inscreve diretamente no próprio toque.
      const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      setPermission(perm);
      localStorage.setItem(ASKED_KEY, '1');
      if (perm !== 'granted') {
        return pushFailure(etapa, `O navegador retornou "${perm}". Confira a permissão nas configurações do app.`);
      }

      // O próprio navegador reaproveita uma inscrição compatível. Não há consulta ou rede entre a permissão e esta chamada.
      // O diagnóstico registra a permissão e se o toque ainda estava ativo, sem presumir a causa da falha.
      const gesture = navigator.userActivation ? (navigator.userActivation.isActive ? 'sim' : 'não') : 'não informado';
      etapa = `Inscrição no navegador (permissão: ${perm}; toque ativo: ${gesture})`;
      let sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey.buffer as ArrayBuffer,
      });

      // Sempre usa as chaves da inscrição atual, inclusive depois de renová-la.
      const salvar = (s: PushSubscription) => {
        const k = s.toJSON().keys;
        if (!k?.p256dh || !k?.auth) throw new Error('A inscrição não retornou as chaves p256dh e auth.');
        return supabase.from('push_subscriptions').upsert(
          {
            user_id: user.id,
            endpoint: s.endpoint,
            p256dh: k.p256dh,
            auth: k.auth,
            user_agent: navigator.userAgent,
          },
          { onConflict: 'endpoint' }
        );
      };

      etapa = 'Salvar inscrição no banco';
      let { error: upsertError } = await salvar(sub);

      // Só renova em conflito de acesso ou endereço repetido. Erro de rede não significa outra conta.
      if (upsertError && ['42501', '23505'].includes(upsertError.code)) {
        console.warn('[push] subscription save failed, renewing subscription', upsertError);
        const saveFailure = pushFailure(etapa, upsertError);
        etapa = 'Cancelar inscrição para renovar';
        if (!await sub.unsubscribe()) throw new Error('O navegador não conseguiu cancelar a inscrição para renovar.');
        setIsSubscribed(false);

        // No iPhone/iPad, pede um novo toque para renovar, sem tentar fabricar um gesto após a resposta do banco.
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        if (isIOS) {
          return { ok: false, motivo: `O aparelho pode estar registrado em outra conta: toque em Ativar de novo (ou em Testar Realtime nesta página). ${saveFailure.motivo}` };
        }
        etapa = 'Renovar inscrição no navegador';
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appServerKey.buffer as ArrayBuffer,
        });
        etapa = 'Salvar inscrição renovada no banco';
        ({ error: upsertError } = await salvar(sub));
      }

      if (upsertError) {
        setIsSubscribed(false);
        return pushFailure(etapa, upsertError);
      }

      setIsSubscribed(true);
      return { ok: true };
    } catch (e) {
      return pushFailure(etapa, e);
    } finally {
      setIsLoading(false);
    }
  }, [isSupported, user]);

  // Desliga somente a inscrição deste navegador; a saída da conta continua usando pushDevice.ts.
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

  // Guarda a escolha da pessoa para o aviso não reaparecer depois de dispensado.
  const dismissPrompt = useCallback(() => {
    localStorage.setItem(ASKED_KEY, '1');
  }, []);

  const hasBeenAsked = typeof window !== 'undefined' && localStorage.getItem(ASKED_KEY) === '1';

  return {
    isSupported,
    permission,
    isSubscribed,
    isLoading,
    isPreparing,
    hasBeenAsked,
    subscribe,
    unsubscribe,
    dismissPrompt,
  };
}
