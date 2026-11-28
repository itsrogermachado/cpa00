// Dynamic copy library for push notifications.
// Single entry point: buildNotificationPayload(event, ctx, userId).
// Textos curtos com valores prioritários para a visualização compacta no celular.

const fmtBRL = (v: number) =>
  v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const signed = (v: number) => `${v >= 0 ? '+' : '−'}R$ ${fmtBRL(Math.abs(v))}`;

const money = (v: number) => `${v < 0 ? '−' : ''}R$ ${fmtBRL(Math.abs(v))}`;
const resultBody = (ctx: NotifCtx, settings: NotificationSettings, streakLabel: string) => {
  const parts: string[] = [];
  if (settings.show_daily_total && ctx.dailyTotal !== undefined) {
    parts.push(`Hoje: ${signed(ctx.dailyTotal)}`);
  }
  if (settings.show_method_name && ctx.methodName) parts.push(ctx.methodName);
  if (settings.show_streak && (ctx.streak ?? 0) >= 2) {
    parts.push(`${ctx.streak} ${streakLabel}`);
  }
  return parts.join(' • ');
};

 export interface NotificationSettings {
   show_profit: boolean;
   show_daily_total: boolean;
   show_streak: boolean;
   show_method_name: boolean;
   silent_on_loss: boolean;
   custom_profit_message?: string;
   custom_profit_body?: string;
   custom_loss_message?: string;
   custom_loss_body?: string;
   // Só para gestores (lidos pelo servidor ao mandar os alertas do time).
   // Se a pessoa nunca mexeu, valem como ligados.
   team_alerts?: boolean;
   team_edit_alerts?: boolean;
   team_daily_summary?: boolean;
   // Personalização de cada tipo de aviso, escolhida pela pessoa no Perfil.
   avisos?: Partial<Record<NotifEvent, AjusteDoAviso>>;
 }

// Opções gerais de quem nunca mexeu nas notificações (mesmo padrão da coluna no banco).
export const AJUSTES_PADRAO: NotificationSettings = {
  show_profit: true,
  show_daily_total: true,
  show_streak: true,
  show_method_name: true,
  silent_on_loss: true,
};

// O que a pessoa pode mudar em cada tipo de aviso. Campo sem valor = comportamento automático do app.
export interface AjusteDoAviso {
  ligado?: boolean; // false = este aviso não é enviado
  titulo?: string; // título próprio, com etiquetas como {valor}
  mensagem?: string; // mensagem própria, com etiquetas
  sem_som?: boolean; // true = chega sem som e sem vibrar; false = sempre com som
}
 
// ---------- Event types ----------
export type NotifEvent =
  | 'op_profit'
  | 'op_loss'
  | 'op_edit'
  | 'op_delete'
  | 'coop_create'
  | 'coop_update'
  | 'expense_create'
  | 'op_expense_create'
  | 'goal_create'
  | 'goal_achieved'
  | 'team_add'
  | 'balance_adjust'
  | 'order_paid'
  | 'surebet_calc';

export interface NotifCtx {
  // operations
  methodName?: string;
  profit?: number; // signed
  dailyTotal?: number; // signed
  streak?: number;
  // generic value events
  amount?: number; // signed when relevant
  total?: number; // saldo total após uma atualização de cooperação/CPA
  // labels
  name?: string; // category, coop name, member name, product name, goal title
  type?: string; // 'coop' | 'cpa' | etc
  // goal achieved
  overflow?: number;
}

export interface NotifPayload {
  title: string;
  body: string;
  tag: string;
  silent: boolean;
  vibrate: number[];
  url: string;
}

const VIBRATE_STRONG = [120, 60, 120, 60, 200];
const VIBRATE_SOFT = [200, 100, 200];
const VIBRATE_PING = [80, 40, 80];

// ---------- Personalização feita pela pessoa ----------

// Etiquetas que a pessoa pode escrever no título/mensagem; o app troca pelo valor real na hora de avisar.
export const ETIQUETAS: Record<string, string> = {
  valor: 'valor (ex.: +R$ 50,00)',
  metodo: 'nome do método',
  total_dia: 'resultado do dia',
  total: 'total do registro',
  sequencia: 'quantas seguidas',
  nome: 'nome do registro',
  tipo: 'Cooperação ou CPA',
  acima: 'quanto passou da meta',
};

// Avisos que o app manda para a própria pessoa, na ordem em que aparecem no Perfil.
// "etiquetas": quais etiquetas fazem sentido em cada um. "exemplo": dados de mentira para a pré-visualização.
export const AVISOS_PERSONALIZAVEIS: Array<{
  evento: NotifEvent;
  nome: string;
  descricao: string;
  etiquetas: string[];
  exemplo: NotifCtx;
}> = [
  { evento: 'op_profit', nome: 'Green', descricao: 'Operação nova com lucro', etiquetas: ['valor', 'metodo', 'total_dia', 'sequencia'], exemplo: { methodName: 'Estratégia VIP', profit: 50, dailyTotal: 150, streak: 3 } },
  { evento: 'op_loss', nome: 'Red', descricao: 'Operação nova com prejuízo', etiquetas: ['valor', 'metodo', 'total_dia', 'sequencia'], exemplo: { methodName: 'Estratégia VIP', profit: -30, dailyTotal: 120, streak: 2 } },
  { evento: 'op_edit', nome: 'Operação editada', descricao: 'Quando você altera uma operação', etiquetas: ['valor', 'metodo'], exemplo: { methodName: 'Estratégia VIP', profit: 45 } },
  { evento: 'op_delete', nome: 'Operação apagada', descricao: 'Quando você exclui uma operação', etiquetas: ['metodo'], exemplo: { methodName: 'Estratégia VIP' } },
  { evento: 'coop_create', nome: 'Coop/CPA registrada', descricao: 'Registro novo de cooperação ou CPA', etiquetas: ['valor', 'total', 'nome', 'tipo'], exemplo: { amount: 200, total: 200, name: 'Casa Exemplo', type: 'coop' } },
  { evento: 'coop_update', nome: 'Coop/CPA atualizada', descricao: 'Quando o valor de um registro muda', etiquetas: ['valor', 'total', 'nome', 'tipo'], exemplo: { amount: 80, total: 1240, name: 'Casa Exemplo', type: 'cpa' } },
  { evento: 'expense_create', nome: 'Gasto', descricao: 'Gasto novo lançado', etiquetas: ['valor', 'nome'], exemplo: { amount: 35.9, name: 'Internet' } },
  { evento: 'op_expense_create', nome: 'Gasto operacional', descricao: 'Gasto operacional novo lançado', etiquetas: ['valor', 'nome'], exemplo: { amount: 120, name: 'Proxy' } },
  { evento: 'goal_achieved', nome: 'Meta batida', descricao: 'Quando uma operação faz você bater uma meta', etiquetas: ['nome', 'acima'], exemplo: { name: 'Meta do mês', overflow: 42 } },
];

// Diz se a pessoa deixou este tipo de aviso ligado. Quem nunca mexeu: ligado.
export const avisoLigado = (settings: NotificationSettings | undefined | null, event: NotifEvent) =>
  settings?.avisos?.[event]?.ligado !== false;

// Troca as etiquetas ({valor}, {metodo}...) do texto da pessoa pelos valores reais do aviso.
// Etiqueta desconhecida fica como está, para a pessoa perceber o erro de digitação.
function preencherEtiquetas(texto: string, event: NotifEvent, ctx: NotifCtx): string {
  const ehGasto = event === 'expense_create' || event === 'op_expense_create';
  const valores: Record<string, string> = {
    valor: ehGasto ? `−R$ ${fmtBRL(Math.abs(ctx.amount ?? 0))}` : signed(ctx.profit ?? ctx.amount ?? 0),
    metodo: ctx.methodName ?? '',
    total_dia: signed(ctx.dailyTotal ?? 0),
    total: ctx.total === undefined ? '' : money(ctx.total),
    sequencia: String(ctx.streak ?? 1),
    nome: ctx.name ?? '',
    tipo: ctx.type === 'cpa' ? 'CPA' : 'Cooperação',
    acima: `R$ ${fmtBRL(Math.abs(ctx.overflow ?? 0))}`,
  };
  return texto
    .replace(/\{(\w+)\}/g, (inteiro, nome: string) => valores[nome] ?? inteiro)
    .replace(/[ \t]{2,}/g, ' ') // etiqueta vazia (ex.: sem método) não deixa espaço duplo
    .trim();
}

// Monta a notificação: começa pelo texto automático do app e aplica por cima o que a pessoa
// personalizou no Perfil (título, mensagem, som). Campo personalizado vazio = fica o automático.
export function buildNotificationPayload(
  event: NotifEvent,
  ctx: NotifCtx,
  userId: string,
  settings?: NotificationSettings | null,
): NotifPayload {
  const automatico = textoAutomatico(event, ctx, userId, settings ?? undefined);
  const ajuste = settings?.avisos?.[event];
  const titulo = ajuste?.titulo?.trim() ? preencherEtiquetas(ajuste.titulo, event, ctx) : '';
  const mensagem = ajuste?.mensagem?.trim() ? preencherEtiquetas(ajuste.mensagem, event, ctx) : '';
  return {
    ...automatico,
    title: titulo || automatico.title,
    // O envio exige uma mensagem; se tudo ficou vazio (ex.: todas as informações desligadas), usa uma frase neutra.
    body: mensagem || automatico.body || 'Toque para ver no painel',
    silent: ajuste?.sem_som ?? automatico.silent,
  };
}

// Texto automático de cada aviso (o que o app manda quando a pessoa não personalizou).
function textoAutomatico(
  event: NotifEvent,
  ctx: NotifCtx,
  userId: string,
   settings?: NotificationSettings,
): NotifPayload {
  const baseTag = `${event}-${userId}`;
  const s = { ...AJUSTES_PADRAO, ...settings };

  switch (event) {
    case 'op_profit': {
      const profit = ctx.profit ?? 0;
      const titleBase = s.custom_profit_message || 'Green';
      const title = s.custom_profit_message
        ? (s.show_profit ? `${titleBase} ${signed(profit)}` : titleBase)
        : (s.show_profit ? `Green ${signed(profit)} 🟢` : 'Green 🟢');
      const body = s.custom_profit_body || resultBody(ctx, s, 'greens');

       return {
         title,
         body,
        tag: baseTag,
        silent: false,
        vibrate: VIBRATE_STRONG,
        url: '/dashboard',
      };
    }
    case 'op_loss': {
      const profit = ctx.profit ?? 0;
      const titleBase = s.custom_loss_message || 'Red';
      const title = s.custom_loss_message
        ? (s.show_profit ? `${titleBase} ${signed(profit)}` : titleBase)
        : (s.show_profit ? `Red ${signed(profit)} 🔴` : 'Red 🔴');
      const body = s.custom_loss_body || resultBody(ctx, s, 'reds');

       return {
         title,
         body,
        tag: baseTag,
         silent: s.silent_on_loss,
        vibrate: VIBRATE_SOFT,
        url: '/dashboard',
      };
    }
    case 'op_edit': {
      const profit = ctx.profit ?? 0;
       const title = s.show_profit ? `Edição ${signed(profit)} ✏️` : 'Operação editada ✏️';
      return {
         title,
         body: s.show_method_name && ctx.methodName ? `${ctx.methodName}` : 'Valores atualizados',
        tag: baseTag,
        silent: true,
        vibrate: VIBRATE_PING,
        url: '/dashboard',
      };
    }
    case 'op_delete': {
      return {
        title: 'Operação removida 🗑️',
        body: ctx.methodName ? `Removida: ${ctx.methodName}` : 'Registro excluído do histórico',
        tag: baseTag,
        silent: true,
        vibrate: VIBRATE_PING,
        url: '/dashboard',
      };
    }
    case 'coop_create': {
      const amount = ctx.amount ?? 0;
      const label = ctx.type === 'cpa' ? 'CPA' : 'Coop.';
      return {
        title: `${label} ${signed(amount)} 💰`,
        body: ctx.total !== undefined ? [`Total ${money(ctx.total)}`, ctx.name].filter(Boolean).join(' • ') : ctx.name || 'Novo registro',
        tag: baseTag,
        silent: false,
        vibrate: VIBRATE_STRONG,
        url: '/dashboard',
      };
    }
    case 'coop_update': {
      const amount = ctx.amount ?? 0;
      const label = ctx.type === 'cpa' ? 'CPA' : 'Coop.';
      return {
        title: `${label} ${signed(amount)} ${amount < 0 ? '📉' : '📈'}`,
        body: ctx.total !== undefined ? [`Total ${money(ctx.total)}`, ctx.name].filter(Boolean).join(' • ') : ctx.name || 'Registro atualizado',
        tag: baseTag,
        silent: false,
        vibrate: VIBRATE_SOFT,
        url: '/dashboard',
      };
    }
    case 'expense_create': {
      const amount = Math.abs(ctx.amount ?? 0);
      return {
        title: `Gasto −R$ ${fmtBRL(amount)}`,
        body: ctx.name ? ctx.name : 'Nova despesa adicionada',
        tag: baseTag,
        silent: true,
        vibrate: VIBRATE_PING,
        url: '/dashboard',
      };
    }
    case 'op_expense_create': {
      const amount = Math.abs(ctx.amount ?? 0);
      return {
        title: `Gasto op. −R$ ${fmtBRL(amount)}`,
        body: ctx.name ? ctx.name : 'Nova despesa operacional',
        tag: baseTag,
        silent: true,
        vibrate: VIBRATE_PING,
        url: '/dashboard',
      };
    }
    case 'goal_create': {
      const amount = Math.abs(ctx.amount ?? 0);
      return {
        title: `Meta R$ ${fmtBRL(amount)}`,
        body: ctx.name ? ctx.name : 'Nova meta criada',
        tag: baseTag,
        silent: true,
        vibrate: VIBRATE_PING,
        url: '/dashboard',
      };
    }
    case 'goal_achieved': {
      const overflow = ctx.overflow ?? 0;
      return {
        title: `Meta batida! 🏆`,
        body: [`+R$ ${fmtBRL(Math.abs(overflow))} acima`, ctx.name].filter(Boolean).join(' • '),
        tag: baseTag,
        silent: false,
        vibrate: VIBRATE_STRONG,
        url: '/dashboard',
      };
    }
    case 'team_add': {
      return {
        title: 'Novo operador no time 👥',
        body: ctx.name ? `${ctx.name} entrou no time` : 'Membro adicionado',
        tag: baseTag,
        silent: false,
        vibrate: VIBRATE_SOFT,
        url: '/dashboard',
      };
    }
    case 'balance_adjust': {
      const amount = ctx.amount ?? 0;
      return {
        title: `Banca ${signed(amount)}`,
        body: ctx.name ? ctx.name : 'Saldo atualizado',
        tag: baseTag,
        silent: true,
        vibrate: VIBRATE_PING,
        url: '/dashboard',
      };
    }
    case 'order_paid': {
      const amount = Math.abs(ctx.amount ?? 0);
      return {
        title: `Venda R$ ${fmtBRL(amount)}`,
        body: ctx.name ? ctx.name : 'Novo pedido pago',
        tag: baseTag,
        silent: false,
        vibrate: VIBRATE_STRONG,
        url: '/dashboard',
      };
    }
    case 'surebet_calc': {
      const amount = ctx.amount ?? 0;
      return {
        title: `Surebet +R$ ${fmtBRL(Math.abs(amount))}`,
        body: 'Lucro estimado disponível na calculadora',
        tag: baseTag,
        silent: true,
        vibrate: VIBRATE_PING,
        url: '/dashboard',
      };
    }
    default:
      return {
        title: '00 CPA',
        body: 'Nova notificação recebida',
        tag: baseTag,
        silent: false,
        vibrate: VIBRATE_PING,
        url: '/dashboard',
      };
  }
}
