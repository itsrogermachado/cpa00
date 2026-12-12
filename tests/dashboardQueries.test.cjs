// Executa a lógica real, simulando apenas React, cache e transporte; não toca no banco.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, mocks = {}) {
  const compiled = ts.transpileModule(readFileSync(resolve(__dirname, '../src', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, { exports, Date, Intl, Promise, require(name) {
    if (name in mocks) return mocks[name];
    if (name === '@/lib/financialPeriod') return load('lib/financialPeriod.ts');
    if (name === '@/lib/fetchAllPages') return load('lib/fetchAllPages.ts');
    return require(name);
  } });
  return exports;
}

const november = { start: new Date(2026, 10, 1), end: new Date(2026, 10, 30) };
function mount(file, hook, period) {
  const configs = [];
  const requests = [];
  const invalidations = [];
  const mocks = {
    react: { useEffect() {}, useMemo: fn => fn() },
    '@/contexts/AuthContext': { useAuth: () => ({ user: { id: 'actor' }, isAdmin: false, isLoading: false }) },
    '@tanstack/react-query': {
      useQuery(config) { configs.push(config); return { data: [], refetch() {} }; },
      useQueryClient: () => ({ invalidateQueries: config => invalidations.push(config.queryKey) }),
    },
    '@/integrations/supabase/client': { supabase: { from(table) {
      const calls = [['from', table]];
      requests.push(calls);
      const query = { then: done => Promise.resolve({ data: [], error: null }).then(done) };
      for (const key of ['select', 'or', 'eq', 'gte', 'lte', 'gt', 'order', 'range', 'limit', 'abortSignal', 'insert']) {
        query[key] = (...args) => { calls.push([key, ...args]); return query; };
      }
      return query;
    } } },
  };
  const result = load(`hooks/${file}.ts`, mocks)[hook](period);
  return { configs, requests, invalidations, result };
}

for (const [file, hook, prefix, column] of [
  ['useOperations', 'useOperations', 'operations', 'operation_date'],
  ['useExpenses', 'useExpenses', 'expenses', 'expense_date'],
  ['useOperationalExpenses', 'useOperationalExpenses', 'operational-expenses', 'expense_date'],
]) {
  test(`${prefix}: filtra novembro antes de paginar e separa cache por período`, async () => {
    const a = mount(file, hook, november);
    const config = a.configs.find(c => c.queryKey[0] === prefix);
    await config.queryFn({ signal: undefined });
    const calls = a.requests[0];
    assert.ok(calls.some(c => c[0] === 'gte' && c[1] === column && c[2] === '2026-11-01'));
    assert.ok(calls.some(c => c[0] === 'lte' && c[1] === column && c[2] === '2026-11-30'));
    assert.ok(calls.findIndex(c => c[0] === 'gte') < calls.findIndex(c => c[0] === 'range'));
    const b = mount(file, hook, { start: new Date(2026, 9, 1), end: new Date(2026, 9, 31) });
    assert.notDeepEqual(Array.from(config.queryKey), Array.from(b.configs.find(c => c.queryKey[0] === prefix).queryKey));
  });
  test(`${prefix}: comparativo sem período continua lendo todo o histórico`, async () => {
    const a = mount(file, hook);
    await a.configs.find(c => c.queryKey[0] === prefix).queryFn({ signal: undefined });
    assert.equal(a.requests[0].some(c => c[0] === 'gte' || c[0] === 'lte'), false);
  });
}

test('Coop + CPA inclui as bordas do dia de São Paulo', async () => {
  const a = mount('useCooperationLedger', 'useCooperationLedger', november);
  await a.configs[0].queryFn({ signal: undefined });
  assert.ok(a.requests[0].some(c => c[0] === 'gte' && c[2] === '2026-11-01T00:00:00-03:00'));
  assert.ok(a.requests[0].some(c => c[0] === 'lte' && c[2] === '2026-11-30T23:59:59.999999-03:00'));
});

test('Gastos futuros são buscados à parte quando o período é limitado', async () => {
  const a = mount('useExpenses', 'useExpenses', november);
  const upcoming = a.configs.find(c => c.queryKey[0] === 'upcoming-expenses');
  assert.equal(upcoming.enabled, true);
  await upcoming.queryFn({ signal: undefined });
  assert.equal(a.requests[0].some(c => c[0] === 'gte' || c[0] === 'lte'), false);
  assert.ok(a.requests[0].some(c => c[0] === 'gt' && c[1] === 'expense_date'));
});

test('Salvar gasto invalida todos os períodos, resumo e gastos futuros', async () => {
  const a = mount('useExpenses', 'useExpenses', november);
  await a.result.createExpense({ category_id: 'category', description: 'Gasto', amount: 20, expense_date: '2026-11-30' });
  assert.deepEqual(a.invalidations.map(k => Array.from(k)), [
    ['expenses', 'actor'], ['financial-summary', 'actor'], ['upcoming-expenses', 'actor'],
  ]);
});

test('Calendário de outubro e metas de novembro permanecem completos com filtro Hoje', () => {
  const { dashboardReadPeriod } = load('lib/dashboardReadPeriod.ts');
  const { periodBounds } = load('lib/financialPeriod.ts');
  const today = new Date(2026, 10, 30);
  const bounds = periodBounds(dashboardReadPeriod({ start: today, end: today }, new Date(2026, 9, 15), false, today));
  assert.equal(bounds.start, '2026-10-01');
  assert.equal(bounds.end, '2026-11-30');
  assert.equal(dashboardReadPeriod(november, today, true, today), undefined);
});

test('Total não impõe limite inicial no histórico', async () => {
  const a = mount('useOperations', 'useOperations', { ...november, allTime: true });
  await a.configs.find(c => c.queryKey[0] === 'operations').queryFn({ signal: undefined });
  assert.equal(a.requests[0].some(c => c[0] === 'gte'), false);
  assert.ok(a.requests[0].some(c => c[0] === 'lte' && c[2] === '2026-11-30'));
});

test('Sequência de notificações para no primeiro resultado contrário sem ler páginas antigas', async () => {
  const { countOutcomeStreak } = load('lib/operationStreak.ts');
  const requests = [];
  const streak = await countOutcomeStreak(true, async (from, to) => {
    requests.push([from, to]);
    return { data: [{ invested_amount: 10, return_amount: 20 }, { invested_amount: 10, return_amount: 10 }, { invested_amount: 10, return_amount: 0 }], error: null };
  });
  assert.equal(streak, 2);
  assert.deepEqual(requests, [[0, 99]]);
});

test('Sequência não é truncada no limite de paginação', async () => {
  const { countOutcomeStreak } = load('lib/operationStreak.ts');
  const streak = await countOutcomeStreak(false, async from => ({
    data: Array.from({ length: from === 0 ? 100 : 2 }, () => ({ invested_amount: 10, return_amount: 0 })), error: null,
  }));
  assert.equal(streak, 102);
});
test('metas incluem o domingo do mês anterior', () => {
  const { dashboardReadPeriod } = load('lib/dashboardReadPeriod.ts');
  const today = new Date(2026, 11, 1);
  const period = dashboardReadPeriod({ start: today, end: today }, today, false, today);
  assert.equal(period.start.getTime(), new Date(2026, 10, 29).getTime());
});

test('push silencioso omite vibrate mesmo quando recebe uma lista vazia', () => {
  const source = readFileSync(resolve(__dirname, '../public/sw-push.js'), 'utf8');
  let push;
  const self = {
    addEventListener(type, handler) { if (type === 'push') push = handler; },
    registration: { showNotification: (_, options) => options },
  };
  vm.runInNewContext(source.replace(/^import .*$/gm, ''), {
    self, cleanupOutdatedCaches() {}, precacheAndRoute() {},
  });
  for (const silent of [true, false]) {
    push({ data: { json: () => ({ silent, vibrate: [] }) },
      waitUntil(options) { assert.equal('vibrate' in options, !silent); } });
  }
});
