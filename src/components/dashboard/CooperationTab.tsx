import { useState, useMemo, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { usePushNotify } from '@/hooks/usePushNotify';
import { useRascunho } from '@/hooks/useRascunho';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { fetchAllPages } from '@/lib/fetchAllPages';
import {
  Plus,
  Trash2,
  Check,
  Handshake,
  Users,
  Landmark,
  Banknote,
  History,
  X,
  Pencil,
  ChevronDown,
  ChevronUp,
  Eye,
  Clock,
  Target,
  Filter,
} from 'lucide-react';
import { format } from 'date-fns';

type RecordType = 'coop' | 'cpa';

interface ChildAccount {
  name: string;
  deposit: number;
  withdrawal: number;
}

interface CooperationRecord {
  id: string;
  user_id: string;
  name: string;
  type: RecordType;
  child_accounts: ChildAccount[];
  treasure: number;
  salary: number;
  total: number;
  previous_total: number;
  created_at: string;
  updated_at: string;
}

const formatCurrency = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

interface CooperationTabProps {
  dateRange?: { start: Date; end: Date };
}

export function CooperationTab({ dateRange }: CooperationTabProps) {
  const { user } = useAuth();
  const notify = usePushNotify();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Editor state
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [recordType, setRecordType] = useState<RecordType>('coop');
  const [cooperationName, setCooperationName] = useState('');
  const [childAccounts, setChildAccounts] = useState<ChildAccount[]>([
    { name: '', deposit: 0, withdrawal: 0 },
  ]);
  const [treasure, setTreasure] = useState(0);
  const [salary, setSalary] = useState(0);


  // Filter state
  const [filterType, setFilterType] = useState<'all' | RecordType>('all');

  // Fetch history
  const { data: history = [], isLoading: historyLoading, isError: historyError, refetch: refetchHistory } = useQuery({
    queryKey: ['cooperations', user?.id],
    queryFn: async ({ signal }) => {
      const data = await fetchAllPages((from, to) => supabase
        .from('cooperations')
        .select('*')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to)
        .abortSignal(signal));
      return data.map((d: any) => ({ ...d, type: d.type || 'coop' })) as CooperationRecord[];
    },
    enabled: !!user,
  });

  // Fetch change history
  const { data: changesMap = {}, isLoading: changesLoading, isError: changesError, refetch: refetchChanges } = useQuery({
    queryKey: ['cooperation-changes', user?.id],
    queryFn: async ({ signal }) => {
      const data = await fetchAllPages((from, to) => supabase
        .from('cooperation_changes')
        .select('*')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to)
        .abortSignal(signal));
      const map: Record<string, Array<{ delta: number; new_total: number; description: string; created_at: string }>> = {};
      for (const change of data ?? []) {
        const cid = (change as any).cooperation_id;
        if (!map[cid]) map[cid] = [];
        map[cid].push(change as any);
      }
      return map;
    },
    enabled: !!user,
  });

  const isLoading = historyLoading || changesLoading;
  const hasError = historyError || changesError;

  // Filter changes by date range for display purposes
  const filteredChangesMap = useMemo(() => {
    if (!dateRange) return changesMap;
    const startStr = format(dateRange.start, 'yyyy-MM-dd');
    const endStr = format(dateRange.end, 'yyyy-MM-dd');
    const result: Record<string, Array<{ delta: number; new_total: number; description: string; created_at: string }>> = {};
    for (const [cid, changes] of Object.entries(changesMap)) {
      const filtered = changes.filter(c => {
        const changeDate = format(new Date(c.created_at), 'yyyy-MM-dd');
        return changeDate >= startStr && changeDate <= endStr;
      });
      if (filtered.length > 0) result[cid] = filtered;
    }
    return result;
  }, [changesMap, dateRange]);

  // IDs of cooperations with activity in date range
  const activeCoopIds = useMemo(() => new Set(Object.keys(filteredChangesMap)), [filteredChangesMap]);

  // Date-filtered history
  const dateFilteredHistory = useMemo(() => {
    if (!dateRange) return history;
    return history.filter(r => activeCoopIds.has(r.id));
  }, [history, dateRange, activeCoopIds]);

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      const salaryValue = recordType === 'cpa' ? 0 : salary;
      const total = childAccountsTotal + treasure + salaryValue;
      if (editingId) {
        const currentRecord = history.find(r => r.id === editingId);
        const previousTotal = currentRecord ? currentRecord.total : 0;
        const delta = total - previousTotal;

        const { error } = await supabase.from('cooperations').update({
          name: cooperationName,
          type: recordType,
          child_accounts: childAccounts as any,
          treasure,
          salary: salaryValue,
          total,
          previous_total: previousTotal,
        }).eq('id', editingId);
        if (error) throw error;

        if (delta !== 0) {
          const typeLabel = recordType === 'cpa' ? 'CPA' : 'Coop';
          const { error: changeError } = await supabase.from('cooperation_changes').insert({
            cooperation_id: editingId,
            user_id: user!.id,
            delta,
            new_total: total,
            description: `Atualização [${typeLabel}]: ${cooperationName || 'Sem nome'}`,
          });
          if (changeError) throw changeError;
        }
        // Devolve o que mudou, para a notificação (onSuccess) saber o valor.
        return { criado: false, delta };
      } else {
        const typeLabel = recordType === 'cpa' ? 'CPA' : 'Coop';
        const { data: inserted, error } = await supabase.from('cooperations').insert({
          user_id: user!.id,
          name: cooperationName,
          type: recordType,
          child_accounts: childAccounts as any,
          treasure,
          salary: salaryValue,
          total,
          previous_total: 0,
        }).select('id').single();
        if (error) throw error;

        const { error: changeError } = await supabase.from('cooperation_changes').insert({
          cooperation_id: inserted.id,
          user_id: user!.id,
          delta: total,
          new_total: total,
          description: `Criação [${typeLabel}]: ${cooperationName || 'Sem nome'}`,
        });
        if (changeError) throw changeError;
        return { criado: true, delta: total };
      }
    },
    onSuccess: (resultado) => {
      // Notificação para o próprio usuário: cooperação/CPA registrada ou atualizada.
      // Atualização sem mudança de valor não avisa.
      if (resultado.criado || resultado.delta !== 0) {
        notify(resultado.criado ? 'coop_create' : 'coop_update', {
          amount: resultado.delta,
          name: cooperationName || undefined,
          type: recordType,
        });
      }
      queryClient.invalidateQueries({ queryKey: ['cooperations', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['cooperation-changes', user?.id] });
      queryClient.invalidateQueries({ predicate: (query) => {
        const key = query.queryKey[0] as string;
        return key === 'cooperations-total' || key === 'cooperations-changes-typed' || key === 'cooperations-active-deposits';
      }});
      toast({ title: editingId ? 'Registro atualizado!' : 'Registro salvo com sucesso!' });
      resetEditor();
    },
    onError: () => {
      toast({ title: 'Erro ao salvar', variant: 'destructive' });
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('cooperations').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cooperations', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['cooperation-changes', user?.id] });
      queryClient.invalidateQueries({ predicate: (query) => {
        const key = query.queryKey[0] as string;
        return key === 'cooperations-total' || key === 'cooperations-changes-typed' || key === 'cooperations-active-deposits';
      }});
      toast({ title: 'Registro excluído' });
    },
  });

  // Como o editor fica sem nada digitado: os dados do registro (ao editar) ou campos vazios (novo).
  const contaVazia: ChildAccount = { name: '', deposit: 0, withdrawal: 0 };
  const registroEditado = editingId ? history.find((r) => r.id === editingId) : undefined;
  const contasDoRegistro = (registroEditado?.child_accounts || []) as ChildAccount[];
  const vazioDoEditor = registroEditado
    ? {
        recordType: registroEditado.type || 'coop',
        cooperationName: registroEditado.name || '',
        childAccounts: contasDoRegistro.length > 0 ? contasDoRegistro : [contaVazia],
        treasure: registroEditado.treasure,
        salary: registroEditado.salary,
      }
    : { recordType: 'coop' as RecordType, cooperationName: '', childAccounts: [contaVazia], treasure: 0, salary: 0 };

  // Rascunho automático do editor (só enquanto ele está aberto): o que é digitado fica guardado
  // no aparelho e volta se a página recarregar. Cada registro editado tem o seu; "nova" tem um só.
  const rascunho = useRascunho(
    isEditing ? `cooperacao:${editingId ?? 'nova'}` : null,
    { recordType, cooperationName, childAccounts, treasure, salary },
    vazioDoEditor,
  );

  // Ao abrir o editor: se há rascunho guardado, devolve para os campos.
  useEffect(() => {
    if (!isEditing) return;
    const salvo = rascunho.ler();
    if (!salvo) return;
    setRecordType(salvo.recordType);
    setCooperationName(salvo.cooperationName);
    setChildAccounts(salvo.childAccounts);
    setTreasure(salvo.treasure);
    setSalary(salvo.salary);
  }, [isEditing, rascunho]);

  // Fecha o editor e limpa os campos. Usado ao salvar e ao clicar em Cancelar —
  // nos dois casos o rascunho não serve mais.
  const resetEditor = () => {
    rascunho.limpar();
    setIsEditing(false);
    setEditingId(null);
    setRecordType('coop');
    setCooperationName('');
    setChildAccounts([{ name: '', deposit: 0, withdrawal: 0 }]);
    setTreasure(0);
    setSalary(0);
  };

  const startEditing = (record: CooperationRecord) => {
    const accounts = (record.child_accounts || []) as ChildAccount[];
    setRecordType(record.type || 'coop');
    setCooperationName(record.name || '');
    setChildAccounts(accounts.length > 0 ? accounts : [{ name: '', deposit: 0, withdrawal: 0 }]);
    setTreasure(record.treasure);
    setSalary(record.salary);
    setEditingId(record.id);
    setIsEditing(true);
  };

  const addChildAccount = () => {
    setChildAccounts((prev) => [...prev, { name: '', deposit: 0, withdrawal: 0 }]);
  };

  const removeChildAccount = (index: number) => {
    setChildAccounts((prev) => prev.filter((_, i) => i !== index));
  };

  const updateChildAccount = (index: number, field: keyof ChildAccount, value: string | number) => {
    setChildAccounts((prev) =>
      prev.map((acc, i) => (i === index ? { ...acc, [field]: value } : acc))
    );
  };

  const childAccountsTotal = useMemo(
    () => childAccounts.reduce((sum, acc) => sum + acc.withdrawal - acc.deposit, 0),
    [childAccounts]
  );

  const salaryValue = recordType === 'cpa' ? 0 : salary;
  const grandTotal = childAccountsTotal + treasure + salaryValue;

  // Pagination & expand state
  const ITEMS_PER_PAGE = 5;
  const [showAll, setShowAll] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filteredHistory = useMemo(() => {
    const base = dateFilteredHistory;
    return filterType === 'all' ? base : base.filter(r => r.type === filterType);
  }, [dateFilteredHistory, filterType]);
  const visibleHistory = showAll ? filteredHistory : filteredHistory.slice(0, ITEMS_PER_PAGE);

  // Compute summary from deltas in the date range
  const coopDeltaTotal = useMemo(() => {
    let coop = 0, cpa = 0;
    for (const record of dateFilteredHistory) {
      const changes = filteredChangesMap[record.id] || [];
      const delta = changes.reduce((s, c) => s + Number(c.delta), 0);
      if (record.type === 'cpa') cpa += delta;
      else coop += delta;
    }
    return { coop, cpa, overall: coop + cpa };
  }, [dateFilteredHistory, filteredChangesMap]);

  const typeBadge = (type: RecordType) => (
    <Badge
      variant="outline"
      className={cn(
        "text-[10px] px-1.5 py-0 h-5 font-semibold",
        type === 'cpa'
          ? "border-blue-500/50 text-blue-400 bg-blue-500/10"
          : "border-success/50 text-success bg-success/10"
      )}
    >
      {type === 'cpa' ? 'CPA' : 'Coop'}
    </Badge>
  );

  if (isEditing) {
    return (
      <div className="space-y-4 animate-fade-in">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Handshake className="h-5 w-5 text-primary" />
            {editingId ? 'Editar Registro' : 'Novo Registro'}
          </h2>
          <Button variant="ghost" size="sm" onClick={resetEditor}>
            <X className="h-4 w-4 mr-1" /> Cancelar
          </Button>
        </div>

        {/* Type Selector */}
        <Card className="border-border/50 bg-card/80 backdrop-blur">
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-muted-foreground mb-2 font-medium">Tipo do registro</p>
            <div className="flex gap-2">
              <Button
                variant={recordType === 'coop' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setRecordType('coop')}
                className="gap-1.5 flex-1"
              >
                <Handshake className="h-4 w-4" /> Cooperação
              </Button>
              <Button
                variant={recordType === 'cpa' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setRecordType('cpa')}
                className="gap-1.5 flex-1"
              >
                <Target className="h-4 w-4" /> CPA
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Nome */}
        <Card className="border-border/50 bg-card/80 backdrop-blur">
          <CardContent className="pt-4 pb-4">
            <Input
              placeholder={recordType === 'cpa' ? "Nome do CPA (ex: CPA Bet365)" : "Nome da cooperação (ex: Parceria João)"}
              value={cooperationName}
              onChange={(e) => setCooperationName(e.target.value)}
              className="text-sm"
            />
          </CardContent>
        </Card>

        {/* Contas Filhas */}
        <Card className="border-border/50 bg-card/80 backdrop-blur">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              Contas Filhas
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="hidden sm:grid grid-cols-[1fr_1fr_40px] gap-2 text-xs text-muted-foreground font-medium px-1">
              <span>Depósito</span>
              <span>Saque</span>
              <span />
            </div>
            {childAccounts.map((acc, i) => (
              <div key={i}>
                <p className="text-xs text-muted-foreground font-medium mb-1 px-1">
                  Conta Filha {i + 1}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_40px] gap-2 items-center">
                  <Input
                    type="number"
                    placeholder="Depósito"
                    value={acc.deposit || ''}
                    onChange={(e) => updateChildAccount(i, 'deposit', parseFloat(e.target.value) || 0)}
                    className="text-sm"
                  />
                  <Input
                    type="number"
                    placeholder="Saque"
                    value={acc.withdrawal || ''}
                    onChange={(e) => updateChildAccount(i, 'withdrawal', parseFloat(e.target.value) || 0)}
                    className="text-sm"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => removeChildAccount(i)}
                    disabled={childAccounts.length <= 1}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={addChildAccount} className="gap-1">
              <Plus className="h-3 w-3" /> Adicionar conta
            </Button>
            <Separator />
            <div className="flex justify-between items-center px-1 font-medium text-sm">
              <span>Subtotal Contas Filhas</span>
              <span className={cn(childAccountsTotal >= 0 ? 'text-success' : 'text-destructive')}>
                {formatCurrency(childAccountsTotal)}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Baú */}
        <Card className="border-border/50 bg-card/80 backdrop-blur">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Landmark className="h-4 w-4 text-primary" />
              Baú
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Input
              type="number"
              placeholder="Valor do Baú"
              value={treasure || ''}
              onChange={(e) => setTreasure(parseFloat(e.target.value) || 0)}
            />
            <div className="flex justify-between items-center px-1 mt-3 font-medium text-sm">
              <span>Subtotal Baú</span>
              <span className={cn(treasure >= 0 ? 'text-success' : 'text-destructive')}>
                {formatCurrency(treasure)}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Salário - only for Coop */}
        {recordType === 'coop' && (
          <Card className="border-border/50 bg-card/80 backdrop-blur">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Banknote className="h-4 w-4 text-primary" />
                Salário
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Input
                type="number"
                placeholder="Valor do Salário"
                value={salary || ''}
                onChange={(e) => setSalary(parseFloat(e.target.value) || 0)}
              />
              <div className="flex justify-between items-center px-1 mt-3 font-medium text-sm">
                <span>Subtotal Salário</span>
                <span className={cn(salary >= 0 ? 'text-success' : 'text-destructive')}>
                  {formatCurrency(salary)}
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Total Geral */}
        <Card className="border-primary/30 bg-primary/5 backdrop-blur">
          <CardContent className="py-4">
            <div className="flex justify-between items-center font-bold text-lg">
              <span>Total Geral</span>
              <span className={cn(grandTotal >= 0 ? 'text-success' : 'text-destructive')}>
                {formatCurrency(grandTotal)}
              </span>
            </div>
          </CardContent>
        </Card>

        <Button
          className="w-full gap-2"
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
        >
          <Check className="h-4 w-4" />
          {saveMutation.isPending ? 'Salvando...' : editingId ? 'Salvar Alterações' : 'Registro Finalizado'}
        </Button>
      </div>
    );
  }

  // ── History view ──

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Handshake className="h-5 w-5 text-primary" />
          Coop + CPA
        </h2>
        <Button onClick={() => setIsEditing(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Novo Registro
        </Button>
      </div>

      {/* Summary cards */}
      {!isLoading && !hasError && dateFilteredHistory.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <Card className="border-success/20 bg-success/5 backdrop-blur">
            <CardContent className="py-3 px-4">
              <p className="text-xs text-muted-foreground">Coop</p>
              <p className={cn('font-bold text-sm', coopDeltaTotal.coop >= 0 ? 'text-success' : 'text-destructive')}>
                {formatCurrency(coopDeltaTotal.coop)}
              </p>
            </CardContent>
          </Card>
          <Card className="border-blue-500/20 bg-blue-500/5 backdrop-blur">
            <CardContent className="py-3 px-4">
              <p className="text-xs text-muted-foreground">CPA</p>
              <p className={cn('font-bold text-sm', coopDeltaTotal.cpa >= 0 ? 'text-success' : 'text-destructive')}>
                {formatCurrency(coopDeltaTotal.cpa)}
              </p>
            </CardContent>
          </Card>
          <Card className="border-primary/30 bg-primary/5 backdrop-blur">
            <CardContent className="py-3 px-4">
              <p className="text-xs text-muted-foreground">Total Geral ({dateFilteredHistory.length})</p>
              <p className={cn('font-bold text-sm', coopDeltaTotal.overall >= 0 ? 'text-success' : 'text-destructive')}>
                {formatCurrency(coopDeltaTotal.overall)}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filter */}
      {!isLoading && !hasError && dateFilteredHistory.length > 0 && (
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <div className="flex gap-1">
            {(['all', 'coop', 'cpa'] as const).map((f) => (
              <Button
                key={f}
                variant={filterType === f ? 'default' : 'ghost'}
                size="sm"
                className="h-7 text-xs"
                onClick={() => setFilterType(f)}
              >
                {f === 'all' ? 'Todos' : f === 'coop' ? 'Coop' : 'CPA'}
              </Button>
            ))}
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : hasError ? (
        <Card className="border-destructive/30">
          <CardContent className="py-6 text-center space-y-2">
            <p className="text-sm text-destructive">Não foi possível carregar todo o histórico.</p>
            <Button variant="outline" size="sm" onClick={() => { void Promise.all([refetchHistory(), refetchChanges()]); }}>
              Tentar novamente
            </Button>
          </CardContent>
        </Card>
      ) : filteredHistory.length === 0 ? (
        <Card className="border-border/50 bg-card/80 backdrop-blur">
          <CardContent className="py-12 text-center">
            <History className="h-12 w-12 mx-auto text-muted-foreground/40 mb-4" />
            <p className="text-muted-foreground">
              {history.length === 0 ? 'Nenhum registro ainda.' : dateFilteredHistory.length === 0 ? 'Nenhum registro neste período.' : 'Nenhum registro deste tipo.'}
            </p>
            <p className="text-sm text-muted-foreground/70 mt-1">
              Clique em "Novo Registro" para começar.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {visibleHistory.map((record) => {
            const accounts = (record.child_accounts || []) as ChildAccount[];
            const accountsTotal = accounts.reduce((s, a) => s + a.withdrawal - a.deposit, 0);
            const isExpanded = expandedId === record.id;
            return (
              <Card key={record.id} className="border-border/50 bg-card/80 backdrop-blur">
                <CardContent className="py-3">
                  {/* Compact row */}
                  <div
                    className="flex items-center justify-between cursor-pointer"
                    onClick={() => setExpandedId(isExpanded ? null : record.id)}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                      )}
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-medium truncate">
                            {record.name || 'Sem nome'}
                          </span>
                          {typeBadge(record.type)}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(record.created_at), 'dd/MM/yyyy')}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className={cn('font-bold text-sm', record.total >= 0 ? 'text-success' : 'text-destructive')}>
                        {formatCurrency(record.total)}
                      </span>
                      {dateRange && (filteredChangesMap[record.id] || []).length > 0 && (() => {
                        const periodDelta = (filteredChangesMap[record.id] || []).reduce((s, c) => s + Number(c.delta), 0);
                        return (
                          <span className={cn('text-[10px]', periodDelta >= 0 ? 'text-success/70' : 'text-destructive/70')}>
                            {periodDelta >= 0 ? '+' : ''}{formatCurrency(periodDelta)}
                          </span>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Expanded details */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-border/30 space-y-3 animate-fade-in">
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm">
                        <div className="flex justify-between sm:flex-col sm:gap-0.5">
                          <span className="text-muted-foreground">Depósito Total</span>
                          <span className="font-medium">{formatCurrency(accounts.reduce((s, a) => s + a.deposit, 0))}</span>
                        </div>
                        <div className="flex justify-between sm:flex-col sm:gap-0.5">
                          <span className="text-muted-foreground">Saque Total</span>
                          <span className="font-medium">{formatCurrency(accounts.reduce((s, a) => s + a.withdrawal, 0))}</span>
                        </div>
                        <div className="flex justify-between sm:flex-col sm:gap-0.5">
                          <span className="text-muted-foreground">Resultado Contas</span>
                          <span className={cn('font-medium', accountsTotal >= 0 ? 'text-success' : 'text-destructive')}>{formatCurrency(accountsTotal)}</span>
                        </div>
                        <div className="flex justify-between sm:flex-col sm:gap-0.5">
                          <span className="text-muted-foreground">Média/Conta</span>
                          <span className="font-medium">
                            {formatCurrency(accounts.length > 0 ? accounts.reduce((s, a) => s + a.deposit, 0) / accounts.length : 0)}
                          </span>
                        </div>
                        <div className="flex justify-between sm:flex-col sm:gap-0.5">
                          <span className="text-muted-foreground">Baú</span>
                          <span className="font-medium">{formatCurrency(record.treasure)}</span>
                        </div>
                        {record.type === 'coop' && (
                          <div className="flex justify-between sm:flex-col sm:gap-0.5">
                            <span className="text-muted-foreground">Salário</span>
                            <span className="font-medium">{formatCurrency(record.salary)}</span>
                          </div>
                        )}
                      </div>
                      {accounts.length > 0 && (
                        <div className="border-t border-border/30 pt-2 space-y-1">
                          {accounts.map((acc, i) => (
                            <div key={i} className="flex justify-between text-xs text-muted-foreground">
                              <span>Conta Filha {i + 1}</span>
                              <span>
                                D: {formatCurrency(acc.deposit)} / S: {formatCurrency(acc.withdrawal)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                      {/* Change history */}
                      {(filteredChangesMap[record.id] || []).length > 0 && (
                        <div className="border-t border-border/30 pt-2 space-y-1">
                          <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                            <Clock className="h-3 w-3" /> Histórico de alterações
                          </span>
                          {(filteredChangesMap[record.id] || []).map((change, i) => (
                            <div key={i} className="flex justify-between text-xs text-muted-foreground">
                              <span>{format(new Date(change.created_at), 'dd/MM/yy HH:mm')} — {change.description}</span>
                              <span className={cn('font-medium', change.delta >= 0 ? 'text-success' : 'text-destructive')}>
                                {change.delta >= 0 ? '+' : ''}{formatCurrency(change.delta)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="flex justify-end gap-1 pt-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-muted-foreground hover:text-primary gap-1"
                          onClick={(e) => { e.stopPropagation(); startEditing(record); }}
                        >
                          <Pencil className="h-3.5 w-3.5" /> Editar
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-muted-foreground hover:text-destructive gap-1"
                          onClick={(e) => { e.stopPropagation(); deleteMutation.mutate(record.id); }}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Excluir
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}

          {filteredHistory.length > ITEMS_PER_PAGE && (
            <Button
              variant="outline"
              size="sm"
              className="w-full gap-2"
              onClick={() => setShowAll(!showAll)}
            >
              <Eye className="h-4 w-4" />
              {showAll ? `Mostrar apenas ${ITEMS_PER_PAGE}` : `Ver todas (${filteredHistory.length})`}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export default CooperationTab;
