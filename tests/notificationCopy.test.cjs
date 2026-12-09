const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function load(path, dependencies = {}, globals = {}) {
  const source = readFileSync(resolve(__dirname, '..', path), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  const exports = {};
  vm.runInNewContext(outputText, {
    ...globals, exports, crypto: require('node:crypto').webcrypto,
    require: (name) => dependencies[name],
  });
  return exports;
}

const shared = load('supabase/functions/_shared/notification-format.ts');
const { buildNotificationPayload, avisoLigado } = load('src/lib/notificationCopy.ts', {
  '../../supabase/functions/_shared/notification-format': shared,
});

test('usa valores do evento e ignora textos personalizados sem perder preferências', () => {
  const settings = {
    custom_profit_message: 'Mensagem antiga',
    avisos: { coop_update: { titulo: 'Título antigo', mensagem: 'Texto antigo', sem_som: true, ligado: false } },
  };
  const payload = buildNotificationPayload('coop_update', {
    actor: 'Ana', name: 'Lançamento Alfa', type: 'cpa', accounts: 1, total: -381.5,
  }, 'actor', settings);
  assert.equal(payload.title, 'Ana • Lançamento Alfa');
  assert.equal(payload.body, 'CPA atualizado · 1 conta · Resultado: −R$ 381,50');
  assert.equal(payload.silent, true);
  assert.equal(avisoLigado(settings, 'coop_update'), false);
});

test('mantém resultado zero e dá uma etiqueta a cada disparo', () => {
  const ctx = { actor: 'Ana', name: 'Cooperação A', accounts: 0, total: 0 };
  const first = buildNotificationPayload('coop_create', ctx, 'actor');
  const second = buildNotificationPayload('coop_create', ctx, 'actor');
  assert.equal(first.body, 'Cooperação registrada · 0 contas · Resultado: R$ 0,00');
  assert.notEqual(first.tag, second.tag);
});

test('limita o título e mantém o dado principal no corpo', () => {
  const payload = buildNotificationPayload('op_edit', {
    actor: 'Ana '.repeat(20), methodName: 'Método '.repeat(25), profit: 1200,
  }, 'actor');
  assert.ok(Array.from(payload.title).length <= 57);
  assert.match(payload.title, /… • .*…$/);
  assert.equal(payload.body, 'Operação atualizada · Resultado: +R$ 1.200,00');
  assert.equal(buildNotificationPayload('test', {}, 'actor').body, 'Envio de teste · 00 CPA');
});

test('envio de equipe exige segredo e vínculo atual e respeita a preferência do gestor', async () => {
  let handler;
  let linked = true;
  let alerts = true;
  const sent = [];
  const rows = {
    team_activity: [{
      id: 'activity', manager_id: 'manager', operator_id: 'actor', operator_name: 'Ana',
      method_name: 'CPA Alfa', kind: 'coop_update',
      notification_details: { action: 'CPA atualizado', accounts: 2, result: 108 },
    }],
    team_members: [{ operator_id: 'actor', manager_id: 'manager' }],
    profiles: [{ id: 'manager', notification_settings: { get team_edit_alerts() { return alerts; } } }],
  };
  const db = {
    from(table) {
      let data = table === 'team_members' && !linked ? [] : rows[table];
      return {
        select() { return this; },
        eq(key, value) { data = data.filter(row => row[key] === value); return this; },
        limit() { return this; },
        async maybeSingle() { return { data: data[0] }; },
      };
    },
  };
  load('supabase/functions/notify-team-manager/index.ts', {
    'https://esm.sh/@supabase/supabase-js@2.45.4': { createClient: () => db },
    '../_shared/notification-format.ts': shared,
    '../_shared/push.ts': {
      senhaDoBancoConfere: async (_db, request) => request.headers.get('x-notify-secret') === 'test',
      opcaoLigada: (settings, key) => settings?.[key] !== false,
      enviarPushParaUsuario: async (_db, receiver, payload) => {
        sent.push({ receiver, payload });
        return { sent: 1 };
      },
    },
  }, { Deno: { serve: callback => { handler = callback; }, env: { get: () => '' } }, Response, console });

  const invoke = (key) => handler(new Request('https://example.test', {
    method: 'POST', headers: { 'x-notify-secret': key }, body: JSON.stringify({ activity_id: 'activity' }),
  }));

  assert.equal((await invoke('wrong')).status, 401);
  linked = false;
  assert.equal((await (await invoke('test')).json()).sent, 0);
  linked = true;
  alerts = false;
  assert.equal((await (await invoke('test')).json()).sent, 0);
  alerts = true;
  assert.equal((await (await invoke('test')).json()).sent, 1);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].receiver, 'manager');
  assert.equal(sent[0].payload.title, 'Ana • CPA Alfa');
  assert.equal(sent[0].payload.body, 'CPA atualizado · 2 contas · Resultado: +R$ 108,00');
});
