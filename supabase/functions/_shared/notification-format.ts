export type NotificationDatum = string | undefined;

function compact(value: string, limit: number): string {
  const normalized = value.trim().replace(/\s+/g, " ");
  const characters = Array.from(normalized);
  return characters.length <= limit ? normalized : characters.slice(0, limit - 1).join("").trimEnd() + "…";
}

export function fixedNotification(actor: string, record: string, action: string, ...details: NotificationDatum[]) {
  return {
    title: `${compact(actor, 22) || "Operador"} • ${compact(record, 32) || "Registro"}`,
    body: [action, ...details.filter(Boolean)].join(" · "),
  };
}

export function notificationMoney(value: number, signed = false) {
  const amount = Math.abs(value).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${value < 0 ? "−" : signed && value > 0 ? "+" : ""}R$ ${amount}`;
}

export function notificationResult(value: number) {
  return `Resultado: ${notificationMoney(value, true)}`;
}

export function notificationAccounts(count: number | undefined) {
  return count === undefined ? undefined : `${count} ${count === 1 ? "conta" : "contas"}`;
}
