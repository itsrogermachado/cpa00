import { supabase } from '@/integrations/supabase/client';

// Chama uma função do banco (RPC) pelo nome.
// Por que existe: o arquivo de tipos gerado do banco (src/integrations/supabase/types.ts)
// ainda não conhece as funções novas do time (get_my_team, get_team_stats...).
// Esse arquivo não se edita à mão, então aqui dizemos ao TypeScript qual é o formato da resposta.
// ponytail: quando o Lovable regenerar o types.ts com essas funções, dá para trocar por supabase.rpc direto.
export const chamarFuncao = supabase.rpc.bind(supabase) as unknown as <T>(
  nome: string,
  args?: Record<string, unknown>,
) => PromiseLike<{ data: T | null; error: { message: string } | null }>;
