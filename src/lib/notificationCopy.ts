import {
  fixedNotification, notificationAccounts, notificationMoney, notificationResult,
} from '../../supabase/functions/_shared/notification-format';

export interface AjusteDoAviso {
  ligado?: boolean;
  sem_som?: boolean;
  titulo?: string;
  mensagem?: string;
}

export interface NotificationSettings {
  silent_on_loss?: boolean;
  team_alerts?: boolean;
  team_edit_alerts?: boolean;
  team_daily_summary?: boolean;
  avisos?: Partial<Record<NotifEvent, AjusteDoAviso>>;
}

export const NOTIFICATION_EVENTS = [
  ['op_profit', 'Nova operação com resultado positivo ou zero'],
  ['op_loss', 'Nova operação com resultado negativo'],
  ['op_edit', 'Operação atualizada'],
  ['op_delete', 'Operação excluída'],
  ['coop_create', 'CPA ou cooperação registrada'],
  ['coop_update', 'CPA ou cooperação atualizada'],
  ['coop_delete', 'CPA ou cooperação excluída'],
  ['expense_create', 'Despesa registrada'],
  ['expense_update', 'Despesa atualizada'],
  ['op_expense_create', 'Despesa operacional registrada'],
  ['op_expense_update', 'Despesa operacional atualizada'],
  ['goal_create', 'Meta criada'],
  ['goal_update', 'Meta atualizada'],
  ['goal_achieved', 'Meta concluída'],
] as const;

export type NotifEvent = typeof NOTIFICATION_EVENTS[number][0];

export interface NotifCtx {
  methodName?: string;
  profit?: number;
  amount?: number;
  total?: number;
  name?: string;
  type?: string;
  accounts?: number;
  actor?: string;
}

export const avisoLigado = (settings: NotificationSettings | undefined | null, event: NotifEvent) =>
  settings?.avisos?.[event]?.ligado !== false;

export function buildNotificationPayload(
  event: NotifEvent | 'test',
  ctx: NotifCtx,
  userId: string,
  settings?: NotificationSettings | null,
) {
  const actor = ctx.actor || 'Operador';
  const coop = ctx.type === 'cpa' ? 'CPA' : 'Cooperação';
  const suffix = ctx.type === 'cpa' ? 'o' : 'a';
  const result = (value: number | undefined) => value === undefined ? undefined : notificationResult(value);
  const money = (value: number | undefined) => value === undefined ? undefined : notificationMoney(value);
  const op = ctx.methodName || 'Operação';
  const name = ctx.name || '';
  const messages: Record<NotifEvent | 'test', [string, string, ...Array<string | undefined>]> = {
    op_profit: [op, 'Operação registrada', result(ctx.profit)],
    op_loss: [op, 'Operação registrada', result(ctx.profit)],
    op_edit: [op, 'Operação atualizada', result(ctx.profit)],
    op_delete: [op, 'Operação excluída', result(ctx.profit)],
    coop_create: [name || coop, `${coop} registrad${suffix}`, notificationAccounts(ctx.accounts), result(ctx.total)],
    coop_update: [name || coop, `${coop} atualizad${suffix}`, notificationAccounts(ctx.accounts), result(ctx.total)],
    coop_delete: [name || coop, `${coop} excluíd${suffix}`, result(ctx.total)],
    expense_create: [name || 'Despesa', 'Despesa registrada', money(ctx.amount)],
    expense_update: [name || 'Despesa', 'Despesa atualizada', money(ctx.amount)],
    op_expense_create: [name || 'Despesa operacional', 'Despesa operacional registrada', money(ctx.amount)],
    op_expense_update: [name || 'Despesa operacional', 'Despesa operacional atualizada', money(ctx.amount)],
    goal_create: [name || 'Meta', 'Meta criada', money(ctx.amount) && `Objetivo: ${money(ctx.amount)}`],
    goal_update: [name || 'Meta', 'Meta atualizada', money(ctx.amount) && `Objetivo: ${money(ctx.amount)}`],
    goal_achieved: [name || 'Meta', 'Meta concluída', result(ctx.total)],
    test: ['Notificação de teste', 'Envio de teste', '00 CPA'],
  };
  const [record, action, ...details] = messages[event];
  const preference = event === 'test' ? undefined : settings?.avisos?.[event]?.sem_som;
  const silent = preference ?? (event === 'op_loss'
    ? settings?.silent_on_loss ?? true
    : !['op_profit', 'coop_create', 'coop_update', 'goal_achieved', 'test'].includes(event));
  return {
    ...fixedNotification(actor, record, action, ...details),
    tag: `${event}-${userId}-${crypto.randomUUID()}`,
    silent,
    vibrate: silent ? [] : [120, 60, 120],
    url: '/dashboard',
  };
}
