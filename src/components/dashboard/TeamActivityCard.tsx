import { useEffect, useRef, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Activity, Pencil, Trash2, TrendingDown, TrendingUp, Handshake } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useTeamActivity, TeamActivity } from '@/hooks/useTeamActivity';
import { cn } from '@/lib/utils';

// Quantas linhas o cartão mostra de cada vez.
const PASSO = 50;

interface TeamActivityCardProps {
  // Operadores do time, para o filtro "ver só um operador".
  operators: { id: string; name: string }[];
  // Chamado quando chega atividade nova, para a aba recalcular os números do time.
  onNewActivity?: () => void;
}

// Ícone e cor de cada tipo de ação, para dar para ler a lista de relance.
function iconeDaAtividade(a: TeamActivity) {
  if (a.kind.endsWith('_delete')) return { Icone: Trash2, cor: 'text-muted-foreground' };
  if (a.kind.endsWith('_update') && a.kind.startsWith('op')) return { Icone: Pencil, cor: 'text-primary' };
  if (a.kind.startsWith('coop')) return { Icone: Handshake, cor: Number(a.amount) >= 0 ? 'text-success' : 'text-destructive' };
  return Number(a.amount) >= 0
    ? { Icone: TrendingUp, cor: 'text-success' }
    : { Icone: TrendingDown, cor: 'text-destructive' };
}

// Cartão "Atividade do time": histórico das últimas ações dos operadores,
// atualizado ao vivo, com filtro por operador e botão "carregar mais".
export function TeamActivityCard({ operators, onNewActivity }: TeamActivityCardProps) {
  const [limite, setLimite] = useState(PASSO);
  const [operador, setOperador] = useState<string>('todos');
  const { data: atividades = [], isLoading, isFetching } = useTeamActivity(
    limite,
    operador === 'todos' ? undefined : operador,
  );

  // Quando a primeira linha da lista muda (chegou coisa nova), avisa a aba.
  // Na primeira carga não avisa, porque os números já foram buscados ao abrir.
  const primeiraId = atividades[0]?.id;
  const ultimaPrimeiraId = useRef<string | undefined>();
  useEffect(() => {
    if (ultimaPrimeiraId.current && primeiraId && primeiraId !== ultimaPrimeiraId.current) {
      onNewActivity?.();
    }
    ultimaPrimeiraId.current = primeiraId;
  }, [primeiraId, onNewActivity]);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Atividade do time
          </CardTitle>
          <CardDescription>O que os operadores fizeram, ao vivo</CardDescription>
        </div>
        {/* Filtro: ver todos ou só um operador */}
        <Select
          value={operador}
          onValueChange={(v) => {
            setOperador(v);
            setLimite(PASSO);
          }}
        >
          <SelectTrigger className="w-full sm:w-48" aria-label="Filtrar por operador">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os operadores</SelectItem>
            {operators.map((op) => (
              <SelectItem key={op.id} value={op.id}>{op.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : atividades.length === 0 ? (
          // Estado vazio: explica o que vai aparecer aqui.
          <p className="text-sm text-muted-foreground py-6 text-center">
            Ainda não há atividade. Quando um operador lançar, editar ou apagar uma operação ou cooperação, aparece aqui na hora.
          </p>
        ) : (
          <>
            <ul className="divide-y divide-border">
              {atividades.map((a) => {
                const { Icone, cor } = iconeDaAtividade(a);
                return (
                  <li key={a.id} className="flex items-start gap-3 py-3">
                    <div className={cn('mt-0.5 rounded-md bg-muted p-1.5 shrink-0', cor)}>
                      <Icone className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium break-words">{a.title}</p>
                      {a.body && <p className="text-xs text-muted-foreground break-words">{a.body}</p>}
                    </div>
                    {/* Há quanto tempo; a data completa aparece ao passar o mouse */}
                    <time
                      dateTime={a.created_at}
                      title={new Date(a.created_at).toLocaleString('pt-BR')}
                      className="text-xs text-muted-foreground whitespace-nowrap shrink-0"
                    >
                      {formatDistanceToNow(new Date(a.created_at), { addSuffix: true, locale: ptBR })}
                    </time>
                  </li>
                );
              })}
            </ul>
            {/* Se veio a quantidade cheia, provavelmente há mais para trás */}
            {atividades.length >= limite && (
              <div className="pt-3 text-center">
                <Button variant="outline" size="sm" disabled={isFetching} onClick={() => setLimite((l) => l + PASSO)}>
                  {isFetching ? 'Carregando...' : 'Carregar mais'}
                </Button>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
