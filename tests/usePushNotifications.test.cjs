// Executa o hook verdadeiro com os recursos externos simulados, sem instalar biblioteca de testes.
// Estes testes verificam a ordem das chamadas e os erros; não substituem um teste no iPhone.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const source = readFileSync(resolve(__dirname, '../src/hooks/usePushNotifications.ts'), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const key = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 1)]);

// Simula apenas o navegador, o banco e a montagem do React, preservando a lógica real do hook.
async function montar(options = {}) {
  const calls = [];
  const storage = new Map();
  let active = false;
  let browserSubscription = options.subscription === undefined ? null : options.subscription;
  let saves = 0;
  let created = 0;
  let cursor = 0;
  let effects = [];
  const slots = [];
  let changed = false;
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [slots[index], (value) => {
        const next = typeof value === 'function' ? value(slots[index]) : value;
        if (slots[index] !== next) changed = true;
        slots[index] = next;
      }];
    },
    useRef(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { current: initial };
      return slots[index];
    },
    useCallback(callback) { return callback; },
    useEffect(callback, dependencies) {
      const index = cursor++;
      const previous = slots[index];
      if (!previous || dependencies.some((value, i) => value !== previous[i])) {
        slots[index] = dependencies;
        effects.push(callback);
      }
    },
  };

  // Uma espera de rede depois do clique encerra o toque nesta simulação mais restritiva.
  const externalWait = () => { if (active) active = false; };
  const notification = {
    permission: options.permission || 'default',
    async requestPermission() {
      calls.push('permission');
      if (!active) throw new DOMException('User gesture required', 'NotAllowedError');
      notification.permission = options.permissionResult || 'granted';
      return notification.permission;
    },
  };
  const subscription = (endpoint, serverKey = key.buffer.slice(key.byteOffset, key.byteOffset + key.length)) => ({
    endpoint,
    options: { applicationServerKey: serverKey },
    toJSON: () => ({ endpoint, keys: options.missingKeys ? {} : { p256dh: 'p256dh', auth: 'auth' } }),
    async unsubscribe() {
      calls.push('unsubscribe');
      externalWait();
      if (options.unsubscribeError) throw options.unsubscribeError;
      if (options.unsubscribeFails) return false;
      browserSubscription = null;
      return true;
    },
  });
  if (browserSubscription === 'same') browserSubscription = subscription('existing');
  if (browserSubscription === 'unknown') browserSubscription = subscription('existing', null);
  if (browserSubscription === 'different') browserSubscription = subscription('old', new Uint8Array([9]).buffer);
  const registration = {
    active: { state: 'activated' },
    pushManager: {
      async getSubscription() { calls.push('getSubscription'); externalWait(); return browserSubscription; },
      async subscribe(pushOptions) {
        calls.push('subscribe');
        assert.equal(pushOptions.userVisibleOnly, true);
        assert.deepEqual(Buffer.from(pushOptions.applicationServerKey), key);
        if (options.subscribeError) throw options.subscribeError;
        if (options.requireGesture !== false && !active) throw new DOMException('User gesture required', 'NotAllowedError');
        if (!browserSubscription) browserSubscription = subscription(`new-${++created}`);
        return browserSubscription;
      },
    },
  };
  const supabase = {
    functions: {
      async invoke() {
        calls.push('vapid'); externalWait();
        return options.vapidResult || { data: { publicKey: key.toString('base64url') }, error: null };
      },
    },
    from() {
      return {
        delete: () => ({ eq: async () => { calls.push('delete'); externalWait(); return { error: null }; } }),
        upsert: async (row) => {
          calls.push('save'); externalWait(); saves++;
          assert.equal(row.user_id, 'user-1');
          assert.equal(row.p256dh, 'p256dh');
          assert.equal(row.auth, 'auth');
          return { error: options.saveErrors?.[saves - 1] || null };
        },
      };
    },
  };
  const user = options.noUser ? null : { id: 'user-1' };
  const exports = {};
  const navigator = {
    userAgent: options.ios === false ? 'Chrome Android' : 'iPhone Safari',
    userActivation: { get isActive() { return active; } },
    serviceWorker: {
      get ready() {
        calls.push('ready'); externalWait();
        return options.workerTimeout ? new Promise(() => {}) : Promise.resolve(registration);
      },
    },
  };
  vm.runInNewContext(compiled, {
    exports,
    require: (name) => name === 'react' ? react : name.includes('AuthContext') ? { useAuth: () => ({ user }) } : { supabase },
    navigator,
    window: { PushManager: {}, Notification: notification },
    Notification: notification,
    localStorage: { getItem: (name) => storage.get(name) || null, setItem: (name, value) => storage.set(name, value) },
    atob, Uint8Array, ArrayBuffer, Error, DOMException, Response,
    // Encurta só o relógio deste teste, sem mudar a espera usada em produção.
    setTimeout: options.workerTimeout ? (callback) => setTimeout(callback, 0) : setTimeout,
    clearTimeout,
    console: { error() {}, warn() {} },
  });
  let hook;
  const flush = async () => {
    for (let i = 0; i < 8; i++) {
      cursor = 0; changed = false;
      hook = exports.usePushNotifications();
      const pending = effects; effects = [];
      pending.forEach((effect) => effect());
      await new Promise((done) => setTimeout(done, 0));
      if (!changed && !effects.length) break;
    }
  };
  await flush();
  return {
    calls, storage,
    get hook() { return hook; },
    async click() { active = true; const result = await hook.subscribe(); active = false; await flush(); return result; },
  };
}

// Buscar a chave ou a inscrição após pedir permissão faria este teste voltar a falhar.
test('prepara antes do clique e inscreve sem espera externa após a permissão', async () => {
  const app = await montar();
  assert.ok(app.calls.includes('vapid'), 'A chave precisa chegar antes do clique');
  const before = app.calls.length;
  const result = await app.click();
  assert.equal(result.ok, true);
  assert.deepEqual(app.calls.slice(before), ['permission', 'subscribe', 'save']);
  assert.equal(app.hook.isSubscribed, true);
});

// Sem o diagnóstico, um erro do navegador se transforma no mesmo aviso genérico de antes.
test('devolve a etapa e o erro original da inscrição', async () => {
  const app = await montar({ subscribeError: new DOMException('Apple push unavailable', 'AbortError') });
  const result = await app.click();
  assert.equal(result.ok, false);
  assert.match(result.motivo, /Inscrição.*AbortError.*Apple push unavailable/i);
  assert.equal(app.hook.isLoading, false);
});

// Uma chave não exposta pelo Safari não prova que a inscrição é incompatível.
test('preserva inscrição existente quando o navegador não expõe a chave', async () => {
  const app = await montar({ subscription: 'unknown', permission: 'granted' });
  assert.equal((await app.click()).ok, true);
  assert.ok(!app.calls.includes('unsubscribe'));
});

// A troca de chave deve terminar antes do toque usado para criar a inscrição nova.
test('limpa inscrição com chave diferente antes do clique', async () => {
  const app = await montar({ subscription: 'different' });
  assert.ok(app.calls.includes('unsubscribe'));
  const before = app.calls.length;
  assert.equal((await app.click()).ok, true);
  assert.deepEqual(app.calls.slice(before), ['permission', 'subscribe', 'save']);
});

// Cancelar e reinscrever automaticamente no iPhone perde o toque; outro clique deve recuperar.
test('conflito de acesso no iPhone pede outro toque e recupera no clique seguinte', async () => {
  const app = await montar({ saveErrors: [{ code: '42501', message: 'new row violates row-level security policy' }] });
  const first = await app.click();
  assert.equal(first.ok, false);
  assert.match(first.motivo, /outra conta.*Ativar.*42501/i);
  assert.equal(app.hook.isSubscribed, false);
  assert.equal(app.calls.filter((call) => call === 'subscribe').length, 1);
  assert.equal((await app.click()).ok, true);
});

// Um erro de rede não é prova de outra conta e não deve cancelar uma inscrição válida.
test('erro comum ao salvar mostra o motivo sem cancelar a inscrição', async () => {
  const app = await montar({ saveErrors: [{ code: 'NETWORK', message: 'Failed to fetch' }] });
  const result = await app.click();
  assert.equal(result.ok, false);
  assert.match(result.motivo, /Salvar.*NETWORK.*Failed to fetch/i);
  assert.ok(!app.calls.includes('unsubscribe'));
});

// Android e desktop continuam recuperando o conflito de acesso na mesma tentativa.
test('Android mantém a renovação automática após conflito de acesso', async () => {
  const app = await montar({ ios: false, requireGesture: false, saveErrors: [{ code: '42501', message: 'RLS' }] });
  assert.equal((await app.click()).ok, true);
  assert.equal(app.calls.filter((call) => call === 'subscribe').length, 2);
});

// Os erros de preparação precisam aparecer mesmo sem chamar as APIs de permissão.
test('chave ausente tem diagnóstico próprio', async () => {
  const app = await montar({ vapidResult: { data: {}, error: null } });
  const result = await app.click();
  assert.equal(result.ok, false);
  assert.match(result.motivo, /chave.*publicKey/i);
  assert.ok(!app.calls.includes('permission'));
});

// Negar ou fechar a pergunta não deve criar inscrição nem gravar chaves no banco.
test('permissão recusada informa a decisão do navegador', async () => {
  const app = await montar({ permissionResult: 'denied' });
  const result = await app.click();
  assert.equal(result.ok, false);
  assert.match(result.motivo, /Permissão.*denied/i);
  assert.ok(!app.calls.includes('subscribe'));
});

// Uma inscrição sem chaves não pode ser salva como se estivesse completa.
test('inscrição sem chaves de envio devolve um motivo', async () => {
  const app = await montar({ missingKeys: true });
  const result = await app.click();
  assert.equal(result.ok, false);
  assert.match(result.motivo, /p256dh.*auth/i);
  assert.ok(!app.calls.includes('save'));
});

// Já ter permissão evita outra pergunta e permite usar o novo toque diretamente.
test('permissão já concedida não faz uma nova pergunta', async () => {
  const app = await montar({ permission: 'granted', subscription: 'same' });
  assert.equal((await app.click()).ok, true);
  assert.ok(!app.calls.includes('permission'));
  assert.ok(!app.calls.includes('unsubscribe'));
});

// Se o app não ativar, a espera precisa acabar e liberar o botão para uma nova tentativa.
test('service worker que não ativa devolve diagnóstico em vez de esperar para sempre', async () => {
  const app = await montar({ workerTimeout: true });
  const result = await app.click();
  assert.equal(result.ok, false);
  assert.match(result.motivo, /service worker.*15 segundos/i);
  assert.ok(!app.calls.includes('permission'));
});

// A resposta de uma função com erro deve revelar o motivo do servidor, não só seu status.
test('mostra o erro e o status recebidos da função da chave', async () => {
  const app = await montar({ vapidResult: {
    data: null,
    error: { message: 'Edge Function returned a non-2xx status code' },
    response: new Response('{"error":"VAPID_PUBLIC_KEY not configured"}', { status: 500 }),
  } });
  const result = await app.click();
  assert.equal(result.ok, false);
  assert.match(result.motivo, /get-vapid-public-key.*HTTP 500.*VAPID_PUBLIC_KEY not configured/i);
});

// Não se pode dizer que uma inscrição foi cancelada quando o navegador recusou o cancelamento.
test('cancelamento recusado conserva a etapa no motivo', async () => {
  const app = await montar({ unsubscribeFails: true, saveErrors: [{ code: '42501', message: 'RLS' }] });
  const result = await app.click();
  assert.equal(result.ok, false);
  assert.match(result.motivo, /Cancelar inscrição.*não conseguiu cancelar/i);
});
