const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const source = fs.readFileSync(path.resolve(__dirname, '../supabase/functions/backup-export/index.ts'), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});

function invoke(snapshot, download, token = 'token') {
  let handler;
  const admin = {
    auth: { getUser: async () => ({ data: { user: { id: 'actor' } } }) },
    rpc: async (name, args) => {
      assert.equal(name, 'admin_backup_snapshot');
      assert.equal(args.requester, 'actor');
      return snapshot;
    },
    storage: { from: () => ({ download }) },
  };
  vm.runInNewContext(outputText, {
    exports: {}, require: () => ({ createClient: () => admin }), Response, btoa,
    Deno: { env: { get: () => '' }, serve: callback => { handler = callback; } },
  });
  return handler(new Request('https://example.test', {
    method: 'POST', headers: { authorization: 'Bearer ' + token },
    body: JSON.stringify({ requester: 'other' }),
  }));
}

const tables = Object.fromEntries('profiles user_roles operations operation_methods expenses expense_categories goals dutching_history tutorials tutorial_links cooperation_changes cooperations team_activity operational_expenses push_subscriptions balance_adjustments team_members notifications suggestions teams goal_push_completions'.split(' ').map(name => [name, []]));
tables.operations = Array.from({ length: 1360 }, (_, id) => ({ id }));
const file = { bucket: 'avatars', path: 'nested/image', size: '30001' };
const snapshot = { data: { tables, files: [file] } };

test('backup exige autenticação e autorização e rejeita falhas SQL', async () => {
  assert.equal((await invoke(snapshot, null, '')).status, 401);
  assert.equal((await invoke({ data: null })).status, 403);
  assert.equal((await invoke({ error: true })).status, 500);
});

test('backup cancela o arquivo quando faltam tabelas ou conteúdo do Storage', async () => {
  assert.equal((await invoke({ data: { tables: {}, files: [] } })).status, 500);
  assert.equal((await invoke(snapshot, async () => ({ error: true }))).status, 500);
  assert.equal((await invoke(snapshot, async () => ({ data: new Blob(['abc']) }))).status, 500);
});

test('backup inclui operações além de mil e preserva os bytes de arquivos em subpastas', async () => {
  const bytes = Buffer.alloc(30001, 255);
  const response = await invoke(snapshot, async () => ({ data: new Blob([bytes]) }));
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.counts.operations, 1360);
  assert.equal(data.tables.operations[1359].id, 1359);
  assert.equal(data.storage.avatars[0].path, file.path);
  assert.deepEqual(Buffer.from(data.storage.avatars[0].base64, 'base64'), bytes);
});
