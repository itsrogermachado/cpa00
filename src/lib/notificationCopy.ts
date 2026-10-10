// Dynamic copy library for push notifications.
// Single entry point: buildNotificationPayload(event, ctx, userId).
// Rules: emoji always at the END of phrases; "R$" prefix; "Green/Red" terms.

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

const fmtBRL = (v: number) =>
  v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const signed = (v: number) => `${v >= 0 ? '+' : '−'}R$ ${fmtBRL(Math.abs(v))}`;

// ---------- Title pools ----------
const PROFIT_TITLES_BIG = [
  'Bateu forte 🚀',
  'Lucro pesado entrou 💸',
  'Operação premium fechada 🔥',
];
const PROFIT_TITLES_NORMAL = [
  'Mais um Green na conta ✅',
  'Operação fechou positiva 📈',
  'Green confirmado 💚',
];
const PROFIT_TITLES_SMALL = [
  'Pequeno mas certo 🟢',
  'Green no bolso ✓',
  'Mais um pingado ☘️',
];
const LOSS_TITLES = [
  'Red controlado 📉',
  'Operação no vermelho ⚠️',
  'Faz parte — segue o jogo 🟠',
];

const STREAK_PROFIT = (n: number) => `${n}ª green seguida 🔥`;
const STREAK_LOSS = (n: number) => `${n} reds seguidos — respira`;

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
  { evento: 'coop_create', nome: 'Coop/CPA registrada', descricao: 'Registro novo de cooperação ou CPA', etiquetas: ['valor', 'nome', 'tipo'], exemplo: { amount: 200, name: 'Casa Exemplo', type: 'coop' } },
  { evento: 'coop_update', nome: 'Coop/CPA atualizada', descricao: 'Quando o valor de um registro muda', etiquetas: ['valor', 'nome', 'tipo'], exemplo: { amount: 80, name: 'Casa Exemplo', type: 'cpa' } },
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
   const s = settings || AJUSTES_PADRAO;

  switch (event) {
    case 'op_profit': {
      const profit = ctx.profit ?? 0;
      const abs = Math.abs(profit);
      let titleBase: string;
      if (s.custom_profit_message) {
        titleBase = s.custom_profit_message;
      } else {
        if (abs >= 100) titleBase = pick(PROFIT_TITLES_BIG);
        else if (abs >= 20) titleBase = pick(PROFIT_TITLES_NORMAL);
        else titleBase = pick(PROFIT_TITLES_SMALL);
      }
       const title = s.show_profit ? `${titleBase} ${signed(profit)}` : titleBase;
       
       let body = '';
       if (s.custom_profit_body) {
         body = s.custom_profit_body;
       } else {
         const lines: string[] = [];
         let bodyLine = '';
         if (s.show_method_name && ctx.methodName) bodyLine += `${ctx.methodName}`;
         if (s.show_daily_total) {
           if (bodyLine) bodyLine += ' • ';
           bodyLine += `Hoje: ${signed(ctx.dailyTotal ?? 0)}`;
         }
         if (bodyLine) lines.push(bodyLine);
         if (s.show_streak && (ctx.streak ?? 0) >= 2) lines.push(STREAK_PROFIT(ctx.streak!));
         body = lines.join('\n');
       }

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
       const titleBase = s.custom_loss_message || pick(LOSS_TITLES);
       const title = s.show_profit ? `${titleBase} ${signed(profit)}` : titleBase;
       
       let body = '';
       if (s.custom_loss_body) {
         body = s.custom_loss_body;
       } else {
         const lines: string[] = [];
         let bodyLine = '';
         if (s.show_method_name && ctx.methodName) bodyLine += `${ctx.methodName}`;
         if (s.show_daily_total) {
           if (bodyLine) bodyLine += ' • ';
           bodyLine += `Hoje: ${signed(ctx.dailyTotal ?? 0)}`;
         }
         if (bodyLine) lines.push(bodyLine);
         if (s.show_streak && (ctx.streak ?? 0) >= 2) lines.push(STREAK_LOSS(ctx.streak!));
         body = lines.join('\n');
       }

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
       const title = s.show_profit ? `Operação atualizada ✏️ ${signed(profit)}` : 'Operação atualizada ✏️';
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
      const label = ctx.type === 'cpa' ? 'CPA' : 'Cooperação';
      return {
        title: `${label} registrada 💰 ${signed(amount)}`,
        body: ctx.name ? ctx.name : 'Novo registro adicionado',
        tag: baseTag,
        silent: false,
        vibrate: VIBRATE_STRONG,
        url: '/dashboard',
      };
    }
    case 'coop_update': {
      const amount = ctx.amount ?? 0;
      const label = ctx.type === 'cpa' ? 'CPA' : 'Cooperação';
      return {
        title: `${label} atualizada 📈 ${signed(amount)}`,
        body: ctx.name ? `${ctx.name}` : 'Registro atualizado',
        tag: baseTag,
        silent: false,
        vibrate: VIBRATE_SOFT,
        url: '/dashboard',
      };
    }
    case 'expense_create': {
      const amount = Math.abs(ctx.amount ?? 0);
      return {
        title: `Gasto registrado 💸 −R$ ${fmtBRL(amount)}`,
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
        title: `Gasto operacional 🏦 −R$ ${fmtBRL(amount)}`,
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
        title: `Meta definida 🎯 R$ ${fmtBRL(amount)}`,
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
        title: `Meta batida! 🏆 +R$ ${fmtBRL(Math.abs(overflow))} acima`,
        body: ctx.name ? `${ctx.name}` : 'Você superou sua meta!',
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
        title: `Banca ajustada 💵 ${signed(amount)}`,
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
        title: `Venda confirmada 🛒 R$ ${fmtBRL(amount)}`,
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
        title: `Surebet calculada 🧮 +R$ ${fmtBRL(Math.abs(amount))} garantido`,
        body: 'Lucro estimado disponível na calculadora',
        tag: baseTag,
        silent: true,
        vibrate: VIBRATE_PING,
        url: '/dashboard',
      };
    }
    default:
      return {
        title: 'Nova Era',
        body: 'Nova notificação recebida',
        tag: baseTag,
        silent: false,
        vibrate: VIBRATE_PING,
        url: '/dashboard',
      };
  }
}