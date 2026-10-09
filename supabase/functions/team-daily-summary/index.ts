// Resumo diário do time por push.
// Quem chama: o agendador do banco (pg_cron), todo dia às 23h de Brasília, com a senha do cofre.
// Para cada gestor que tem operadores (e não desligou o resumo no Perfil), soma o dia do time
// com a mesma fórmula do painel (função do banco get_team_stats) e manda um push.
// Dia sem nenhum movimento no time: não manda nada.
//
// Para testar na mão, o corpo pode trazer { "manager_id": "...", "date": "AAAA-MM-DD" }.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { enviarPushParaUsuario, opcaoLigada, senhaDoBancoConfere } from "../_shared/push.ts";

const responder = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });

// Dinheiro no formato brasileiro, com sinal: +R$ 1.240,00 / −R$ 20,00.
const brl = (v: number) =>
  `${v >= 0 ? "+" : "−"}R$ ${Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Data de hoje no horário de Brasília, no formato AAAA-MM-DD.
const hojeEmBrasilia = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

interface LinhaStats {
  nickname: string | null;
  full_name: string | null;
  total_operations: number;
  total_profit: number;
  total_expenses: number;
  net_profit: number;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return responder({ error: "Method not allowed" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  if (!(await senhaDoBancoConfere(admin, req))) {
    return responder({ error: "Unauthorized" }, 401);
  }

  try {
    const corpo = await req.json().catch(() => ({}));
    const dia: string = corpo.date || hojeEmBrasilia();

    // Lista de gestores: o informado no teste, ou todos que têm pelo menos um operador.
    let gestores: string[];
    if (corpo.manager_id) {
      gestores = [corpo.manager_id];
    } else {
      const { data, error } = await admin.from("team_members").select("manager_id");
      if (error) throw error;
      gestores = [...new Set((data || []).map((r) => r.manager_id as string))];
    }

    const relatorio: Record<string, unknown>[] = [];

    for (const gestorId of gestores) {
      // Respeita o botão "resumo diário" do Perfil do gestor.
      const { data: perfil } = await admin
        .from("profiles")
        .select("notification_settings")
        .eq("id", gestorId)
        .maybeSingle();
      if (!opcaoLigada(perfil?.notification_settings, "team_daily_summary")) {
        relatorio.push({ gestorId, skipped: "resumo desligado" });
        continue;
      }

      // Números do dia de cada operador.
      const { data: stats, error } = await admin.rpc("get_team_stats", {
        p_manager: gestorId,
        p_start: dia,
        p_end: dia,
      });
      if (error) throw error;

      const linhas = ((stats || []) as LinhaStats[]).map((s) => ({
        nome: s.nickname || s.full_name || "Operador",
        ops: Number(s.total_operations),
        bruto: Number(s.total_profit),
        gastos: Number(s.total_expenses),
        liquido: Number(s.net_profit),
      }));

      // Só conta quem teve algum movimento no dia (operação, cooperação ou gasto).
      const ativos = linhas.filter((l) => l.ops > 0 || l.bruto !== 0 || l.gastos !== 0);
      if (ativos.length === 0) {
        relatorio.push({ gestorId, skipped: "time sem movimento no dia" });
        continue;
      }

      const totalLiquido = ativos.reduce((s, l) => s + l.liquido, 0);
      const totalOps = ativos.reduce((s, l) => s + l.ops, 0);
      const ordenados = [...ativos].sort((a, b) => b.liquido - a.liquido);
      const melhor = ordenados[0];
      const pior = ordenados[ordenados.length - 1];

      // Texto do resumo. O "menor resultado" só aparece quando há mais de um operador ativo.
      const linhaDestaque =
        ordenados.length > 1
          ? `Destaque: ${melhor.nome} (${brl(melhor.liquido)}) • Menor: ${pior.nome} (${brl(pior.liquido)})`
          : `Destaque: ${melhor.nome} (${brl(melhor.liquido)})`;

      const resultado = await enviarPushParaUsuario(admin, gestorId, {
        title: `Resumo do time hoje: ${brl(totalLiquido)} 📊`,
        body: `${totalOps} operaç${totalOps === 1 ? "ão" : "ões"} • ${ativos.length} operador${ativos.length === 1 ? "" : "es"} ativo${ativos.length === 1 ? "" : "s"}\n${linhaDestaque}`,
        url: "/dashboard?tab=team",
        tag: `team-summary-${dia}`,
      });

      relatorio.push({ gestorId, totalLiquido, totalOps, ...resultado });
    }

    return responder({ dia, relatorio });
  } catch (err) {
    console.error("team-daily-summary error:", err);
    return responder({ error: (err as Error).message }, 500);
  }
});
