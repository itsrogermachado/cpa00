import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Não autorizado' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Não autorizado' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let startDate: string | null = null;
    let endDate: string | null = null;
    try {
      const body = await req.json();
      startDate = body.startDate || null;
      endDate = body.endDate || null;
    } catch {
      // no body
    }

    // --- Fetch operations (paginated) ---
    const PAGE_SIZE = 1000;
    const allOperations: Array<{ user_id: string; invested_amount: number; return_amount: number }> = [];
    let from = 0;

    while (true) {
      let query = supabase
        .from('operations')
        .select('user_id, invested_amount, return_amount')
        .order('operation_date', { ascending: false })
        .order('created_at', { ascending: false })
        .order('id', { ascending: false });

      if (startDate) query = query.gte('operation_date', startDate);
      if (endDate) query = query.lte('operation_date', endDate);

      const { data, error } = await query.range(from, from + PAGE_SIZE - 1);
      if (error) throw error;

      const page = data ?? [];
      allOperations.push(...page);
      if (page.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }

    // --- Fetch cooperation_changes (paginated) ---
    const allCoopChanges: Array<{ user_id: string; delta: number }> = [];
    from = 0;

    while (true) {
      let query = supabase
        .from('cooperation_changes')
        .select('user_id, delta')
        .order('id', { ascending: false });

      if (startDate) query = query.gte('created_at', `${startDate}T00:00:00`);
      if (endDate) query = query.lte('created_at', `${endDate}T23:59:59`);

      const { data, error } = await query.range(from, from + PAGE_SIZE - 1);
      if (error) throw error;

      const page = data ?? [];
      allCoopChanges.push(...page);
      if (page.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }

    // --- Fetch profiles ---
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('id, full_name')
      .order('full_name');
    if (profilesError) throw profilesError;

    // --- Calculate profit = operations + coop deltas ---
    const profitByUser = new Map<string, number>();
    for (const profile of profiles || []) {
      profitByUser.set(profile.id, 0);
    }

    for (const op of allOperations) {
      if (!profitByUser.has(op.user_id)) continue;
      profitByUser.set(op.user_id, (profitByUser.get(op.user_id) ?? 0) + Number(op.return_amount) - Number(op.invested_amount));
    }

    for (const c of allCoopChanges) {
      if (!profitByUser.has(c.user_id)) continue;
      profitByUser.set(c.user_id, (profitByUser.get(c.user_id) ?? 0) + Number(c.delta));
    }

    const fullSorted = (profiles || [])
      .map((profile) => ({
        userId: profile.id,
        profit: profitByUser.get(profile.id) ?? 0,
      }))
      .sort((a, b) => b.profit - a.profit);

    const sorted = fullSorted.slice(0, 10);
    const userPosition = fullSorted.findIndex((r) => r.userId === user.id) + 1;
    const userProfit = profitByUser.get(user.id) ?? 0;

    const ranking = sorted.map((entry, index) => ({
      position: index + 1,
      name: entry.userId === user.id ? 'Você' : `Jogador #${index + 1}`,
      profit: entry.profit,
      isCurrentUser: entry.userId === user.id,
    }));

    const userInTop10 = sorted.some(r => r.userId === user.id);

    return new Response(JSON.stringify({
      ranking,
      currentUser: {
        position: userPosition || (fullSorted.length + 1),
        profit: userProfit,
        inTop10: userInTop10,
      },
      totalPlayers: fullSorted.length,
      period: startDate && endDate ? 'custom' : 'alltime',
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
