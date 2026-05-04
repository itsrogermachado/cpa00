import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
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
import { Receipt, Handshake, Target } from 'lucide-react';
import { cn } from '@/lib/utils';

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

export function OperatorDetailsDialog({
  operatorId,
  operatorName,
  open,
  onOpenChange,
  dateRange,
}: OperatorDetailsDialogProps) {
  const [activeTab, setActiveTab] = useState('operations');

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

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Detalhes de {operatorName || 'Operador'}
            {dateRange && (
              <span className="text-xs font-normal text-muted-foreground ml-2">
                ({format(dateRange.start, 'dd/MM')} - {format(dateRange.end, 'dd/MM')})
              </span>
            )}
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="operations" className="gap-2">
              <Receipt className="h-4 w-4" />
              Operações
            </TabsTrigger>
            <TabsTrigger value="coop" className="gap-2">
              <Handshake className="h-4 w-4" />
              Coop / CPA
            </TabsTrigger>
          </TabsList>

          <TabsContent value="operations" className="mt-4">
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

          <TabsContent value="coop" className="mt-4">
            {coopsLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              </div>
            ) : coops.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  Nenhuma cooperação ou CPA encontrado para este operador.
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {coops.map((record) => (
                  <Card key={record.id} className="overflow-hidden">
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
                        <span className="text-xs text-muted-foreground">Saldo Atual</span>
                        <span className={cn(
                          "font-bold",
                          record.total >= 0 ? "text-success" : "text-destructive"
                        )}>
                          {formatCurrency(record.total)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 mt-2 text-[10px] text-muted-foreground">
                        {record.type === 'cpa' ? (
                          <Target className="h-3 w-3" />
                        ) : (
                          <Handshake className="h-3 w-3" />
                        )}
                        Criado em {format(new Date(record.created_at), 'dd/MM/yyyy')}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
