import { useState, useMemo, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useOperations } from '@/hooks/useOperations';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { OperationsTable } from './OperationsTable';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { Receipt, Handshake, Target, History } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';

interface OperatorDetailsDialogProps {
  operatorId: string | null;
  operatorName: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dateRange?: { start: Date; end: Date };
}

interface CooperationRecord {
  id: string;
  name: string;
  type: 'coop' | 'cpa';
  total: number;
  created_at: string;
}

interface CooperationChange {
  id: string;
  cooperation_id: string;
  delta: number;
  new_total: number;
  description: string;
  created_at: string;
}

export function OperatorDetailsDialog({
  operatorId,
  operatorName,
  open,
  onOpenChange,
  dateRange,
}: OperatorDetailsDialogProps) {
  const [activeTab, setActiveTab] = useState('operations');
  const queryClient = useQueryClient();

  // Real-time updates for coop/cpa data
  useEffect(() => {
    if (!operatorId || !open) return;

    const channel = supabase
      .channel(`operator-details-${operatorId}`)
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'cooperations', 
        filter: `user_id=eq.${operatorId}` 
      }, () => {
        queryClient.invalidateQueries({ queryKey: ['operator-cooperations', operatorId] });
      })
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'cooperation_changes', 
        filter: `user_id=eq.${operatorId}` 
      }, () => {
        queryClient.invalidateQueries({ queryKey: ['operator-cooperation-changes', operatorId] });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [operatorId, open, queryClient]);

  const { operations, isLoading: opsLoading } = useOperations(dateRange, operatorId || undefined);

  const { data: coops = [], isLoading: coopsLoading } = useQuery({
    queryKey: ['operator-cooperations', operatorId],
    queryFn: async () => {
      if (!operatorId) return [];
      const { data, error } = await supabase
        .from('cooperations')
        .select('*')
        .eq('user_id', operatorId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as CooperationRecord[];
    },
    enabled: !!operatorId && open,
  });

  const { data: changes = [], isLoading: changesLoading } = useQuery({
    queryKey: ['operator-cooperation-changes', operatorId],
    queryFn: async () => {
      if (!operatorId) return [];
      const { data, error } = await supabase
        .from('cooperation_changes')
        .select('*')
        .eq('user_id', operatorId)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data as CooperationChange[];
    },
    enabled: !!operatorId && open,
  });

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col p-0">
        <DialogHeader className="p-6 pb-0">
          <DialogTitle className="flex items-center gap-2">
            Detalhes de {operatorName || 'Operador'}
            {dateRange && (
              <span className="text-xs font-normal text-muted-foreground ml-2">
                ({format(dateRange.start, 'dd/MM')} - {format(dateRange.end, 'dd/MM')})
              </span>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="px-6 flex-1 overflow-hidden">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col">
            <TabsList className="grid w-full grid-cols-2 mt-4">
              <TabsTrigger value="operations" className="gap-2">
                <Receipt className="h-4 w-4" />
                Operações
              </TabsTrigger>
              <TabsTrigger value="coop" className="gap-2">
                <Handshake className="h-4 w-4" />
                Coop / CPA
              </TabsTrigger>
            </TabsList>

            <div className="flex-1 overflow-y-auto pt-4 pb-6">
              <TabsContent value="operations" className="mt-0">
                <OperationsTable
                  operations={operations}
                  onEdit={() => {}}
                  onDelete={() => {}}
                  onAdd={() => {}}
                  isLoading={opsLoading}
                />
                <p className="text-[10px] text-muted-foreground mt-2 text-center">
                  * Apenas visualização. Edições devem ser feitas pelo próprio operador.
                </p>
              </TabsContent>

              <TabsContent value="coop" className="mt-0 space-y-6">
                {/* Active Records */}
                <div>
                  <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                    <Handshake className="h-4 w-4 text-primary" />
                    Saldos Atuais
                  </h3>
                  {coopsLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    </div>
                  ) : coops.length === 0 ? (
                    <Card>
                      <CardContent className="py-8 text-center text-muted-foreground text-sm">
                        Nenhuma cooperação ou CPA encontrado.
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2">
                      {coops.map((record) => (
                        <Card key={record.id} className="overflow-hidden bg-muted/30">
                          <CardHeader className="p-4 pb-2">
                            <div className="flex items-center justify-between">
                              <CardTitle className="text-sm font-semibold truncate max-w-[150px]">
                                {record.name || 'Sem nome'}
                              </CardTitle>
                              <Badge
                                variant="outline"
                                className={cn(
                                  "text-[10px] px-1.5 py-0 h-5 font-semibold",
                                  record.type === 'cpa'
                                    ? "border-blue-500/50 text-blue-400 bg-blue-500/10"
                                    : "border-success/50 text-success bg-success/10"
                                )}
                              >
                                {record.type === 'cpa' ? 'CPA' : 'Coop'}
                              </Badge>
                            </div>
                          </CardHeader>
                          <CardContent className="p-4 pt-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-muted-foreground">Saldo</span>
                              <span className={cn(
                                "font-bold",
                                record.total >= 0 ? "text-success" : "text-destructive"
                              )}>
                                {formatCurrency(record.total)}
                              </span>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>

                {/* Recent Changes History */}
                <div>
                  <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                    <History className="h-4 w-4 text-primary" />
                    Histórico de Alterações (Últimas 50)
                  </h3>
                  {changesLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    </div>
                  ) : changes.length === 0 ? (
                    <Card>
                      <CardContent className="py-8 text-center text-muted-foreground text-sm">
                        Nenhuma alteração registrada.
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="space-y-2">
                      {changes.map((change) => (
                        <div 
                          key={change.id} 
                          className="flex items-center justify-between p-3 rounded-lg border bg-card/50 text-sm"
                        >
                          <div className="flex flex-col gap-0.5">
                            <span className="font-medium">{change.description}</span>
                            <span className="text-[10px] text-muted-foreground">
                              {format(new Date(change.created_at), 'dd/MM/yyyy HH:mm')}
                            </span>
                          </div>
                          <div className="flex flex-col items-end gap-0.5">
                            <span className={cn(
                              "font-bold",
                              change.delta >= 0 ? "text-success" : "text-destructive"
                            )}>
                              {change.delta > 0 ? '+' : ''}{formatCurrency(change.delta)}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              Novo: {formatCurrency(change.new_total)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </TabsContent>
            </div>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
