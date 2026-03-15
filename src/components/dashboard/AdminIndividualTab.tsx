import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { localDayStart, localDayEnd } from '@/lib/dateOnly';
import { useAllUsers } from '@/hooks/useAllUsers';
import { useOperations } from '@/hooks/useOperations';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter,
} from '@/components/ui/table';
import { Users, TrendingUp, TrendingDown, Search, Trash2 } from 'lucide-react';
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface AdminIndividualTabProps {
  dateRange: { start: Date; end: Date };
}

export function AdminIndividualTab({ dateRange }: AdminIndividualTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const { user } = useAuth();
  
  const { users, isLoading: usersLoading, refetch: refetchUsers } = useAllUsers();
  const { operations: allOperations, isLoading: opsLoading } = useOperations(dateRange, undefined, true);

  // Fetch ALL cooperation_changes in the date range
  const { data: allCoopChanges = [], isLoading: coopLoading } = useQuery({
    queryKey: ['admin-individual-coop-changes', format(dateRange.start, 'yyyy-MM-dd'), format(dateRange.end, 'yyyy-MM-dd')],
    queryFn: async () => {
      const startStr = format(dateRange.start, 'yyyy-MM-dd');
      const endStr = format(dateRange.end, 'yyyy-MM-dd');

      const PAGE_SIZE = 1000;
      const all: Array<{ user_id: string; delta: number }> = [];
      let from = 0;

      while (true) {
        const { data, error } = await supabase
          .from('cooperation_changes')
          .select('user_id, delta')
          .gte('created_at', localDayStart(startStr))
          .lte('created_at', localDayEnd(endStr))
          .order('id', { ascending: false })
          .range(from, from + PAGE_SIZE - 1);
        if (error) throw error;
        const page = data ?? [];
        all.push(...page);
        if (page.length < PAGE_SIZE) break;
        from += PAGE_SIZE;
      }
      return all;
    },
  });

  const isLoading = usersLoading || opsLoading || coopLoading;

  // Build per-user coop totals
  const coopByUser = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of allCoopChanges) {
      map.set(c.user_id, (map.get(c.user_id) ?? 0) + Number(c.delta));
    }
    return map;
  }, [allCoopChanges]);

  const usersProfits = useMemo(() => {
    return users
      .map(user => {
        const userOps = allOperations.filter(op => op.user_id === user.id);
        const invested = userOps.reduce((sum, op) => sum + Number(op.invested_amount), 0);
        const returned = userOps.reduce((sum, op) => sum + Number(op.return_amount), 0);
        const opsProfit = returned - invested;
        const coopDelta = coopByUser.get(user.id) ?? 0;
        const profit = opsProfit + coopDelta;

        return {
          ...user,
          profit,
          operationsCount: userOps.length,
        };
      })
      .sort((a, b) => b.profit - a.profit);
  }, [users, allOperations, coopByUser]);

  const filteredUsers = useMemo(() => {
    if (!searchQuery.trim()) return usersProfits;
    
    const query = searchQuery.toLowerCase().trim();
    return usersProfits.filter(user => {
      const nameMatch = user.full_name?.toLowerCase().includes(query);
      const emailMatch = user.email?.toLowerCase().includes(query);
      return nameMatch || emailMatch;
    });
  }, [usersProfits, searchQuery]);

  const totalProfit = useMemo(() => {
    return filteredUsers.reduce((sum, user) => sum + user.profit, 0);
  }, [filteredUsers]);

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const response = await supabase.functions.invoke('delete-user', {
        body: { user_id: deleteTarget.id },
      });

      if (response.error) {
        throw new Error(response.error.message || 'Erro ao excluir usuário');
      }

      const result = response.data;
      if (result?.error) {
        throw new Error(result.error);
      }

      toast.success(`Usuário "${deleteTarget.name}" excluído com sucesso`);
      refetchUsers();
    } catch (err: any) {
      toast.error(err.message || 'Erro ao excluir usuário');
    } finally {
      setIsDeleting(false);
      setDeleteTarget(null);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-muted-foreground text-center">Carregando...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Lucro por Usuário
            </CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome ou email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Usuário</TableHead>
                <TableHead>Email</TableHead>
                <TableHead className="text-center">Operações</TableHead>
                <TableHead className="text-right">Lucro</TableHead>
                <TableHead className="text-center w-16">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                    {searchQuery ? 'Nenhum usuário encontrado com essa busca' : 'Nenhum usuário encontrado'}
                  </TableCell>
                </TableRow>
              ) : (
                filteredUsers.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{u.full_name || 'Sem nome'}</span>
                        {u.role === 'admin' && (
                          <Badge variant="secondary" className="text-xs">
                            Admin
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {u.email || '-'}
                    </TableCell>
                    <TableCell className="text-center text-muted-foreground">
                      {u.operationsCount}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {u.profit >= 0 ? (
                          <TrendingUp className="h-4 w-4 text-success" />
                        ) : (
                          <TrendingDown className="h-4 w-4 text-destructive" />
                        )}
                        <span
                          className={
                            u.profit >= 0 ? 'text-success font-medium' : 'text-destructive font-medium'
                          }
                        >
                          {formatCurrency(u.profit)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      {u.id !== user?.id && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => setDeleteTarget({ id: u.id, name: u.full_name || u.email || 'Sem nome' })}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={4} className="font-semibold">
                  Total
                </TableCell>
                <TableCell className="text-right">
                  <span
                    className={
                      totalProfit >= 0
                        ? 'text-success font-semibold'
                        : 'text-destructive font-semibold'
                    }
                  >
                    {formatCurrency(totalProfit)}
                  </span>
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </CardContent>
      </Card>

      <ConfirmDeleteDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        onConfirm={handleDeleteUser}
        title="Excluir Usuário"
        description={`Tem certeza que deseja excluir o usuário "${deleteTarget?.name}"? Todos os dados deste usuário (operações, despesas, metas, etc.) serão permanentemente removidos. Esta ação não pode ser desfeita.`}
      />
    </>
  );
}
