import { useState, useMemo, memo, useCallback } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Expense, isExpenseEffective } from '@/hooks/useExpenses';
import { parseDateOnly } from '@/lib/dateOnly';
import { Button } from '@/components/ui/button';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Pencil, Trash2, Plus, ChevronDown, ChevronRight, CheckCircle, Clock } from 'lucide-react';
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';
import { cn } from '@/lib/utils';

interface ExpensesTableProps {
  expenses: Expense[];
  onEdit: (expense: Expense) => void;
  onDelete: (id: string) => void;
  onAdd: () => void;
  isLoading?: boolean;
}

interface CategoryGroup {
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  total: number;
  count: number;
  expenses: Expense[];
}

function ExpensesTableComponent({ expenses, onEdit, onDelete, onAdd, isLoading }: ExpensesTableProps) {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState<string | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());

  const categoryGroups = useMemo(() => {
    const groups: Record<string, CategoryGroup> = {};
    expenses.forEach(expense => {
      const catId = expense.category_id || 'uncategorized';
      if (!groups[catId]) {
        groups[catId] = {
          categoryId: catId,
          categoryName: expense.category?.name || 'Sem categoria',
          categoryColor: expense.category?.color || '#6B7280',
          total: 0,
          count: 0,
          expenses: [],
        };
      }
      groups[catId].total += Number(expense.amount);
      groups[catId].count += 1;
      groups[catId].expenses.push(expense);
    });
    // Sort groups by total descending
    return Object.values(groups).sort((a, b) => b.total - a.total);
  }, [expenses]);

  const toggleCategory = useCallback((categoryId: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(categoryId)) next.delete(categoryId);
      else next.add(categoryId);
      return next;
    });
  }, []);

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  const handleDeleteClick = useCallback((id: string) => {
    setExpenseToDelete(id);
    setDeleteDialogOpen(true);
  }, []);

  const handleConfirmDelete = useCallback(() => {
    if (expenseToDelete) {
      onDelete(expenseToDelete);
      setDeleteDialogOpen(false);
      setExpenseToDelete(null);
    }
  }, [expenseToDelete, onDelete]);

  return (
    <>
      <div className="bg-card border border-border rounded-xl premium-shadow overflow-hidden animate-slide-up-fade">
        <div className="relative p-3 md:p-5 border-b border-border flex items-center justify-between overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-muted/30 via-transparent to-muted/30 pointer-events-none" />
          <h3 className="relative text-base md:text-lg font-semibold text-foreground">Meus Gastos</h3>
          <Button size="sm" onClick={onAdd} className="relative gap-1.5 md:gap-2 text-xs md:text-sm h-8 md:h-9 btn-premium text-primary-foreground">
            <Plus className="h-3.5 w-3.5 md:h-4 md:w-4" />
            <span className="hidden sm:inline">Novo Gasto</span>
            <span className="sm:hidden">Novo</span>
          </Button>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-b border-border/50 bg-muted/30">
                <TableHead className="text-xs md:text-sm font-semibold w-6 px-1"></TableHead>
                <TableHead className="text-xs md:text-sm font-semibold">Categoria</TableHead>
                <TableHead className="text-xs md:text-sm font-semibold w-10">Qtd</TableHead>
                <TableHead className="text-xs md:text-sm hidden lg:table-cell font-semibold">Descrição</TableHead>
                <TableHead className="text-xs md:text-sm hidden sm:table-cell font-semibold">Status</TableHead>
                <TableHead className="text-xs md:text-sm text-right font-semibold">Valor</TableHead>
                <TableHead className="text-xs md:text-sm text-right font-semibold w-20">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                      Carregando...
                    </div>
                  </TableCell>
                </TableRow>
              ) : expenses.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    Nenhum gasto encontrado
                  </TableCell>
                </TableRow>
              ) : (
                categoryGroups.map((group) => {
                  const isExpanded = expandedCategories.has(group.categoryId);
                  return (
                    <CategoryGroupRows
                      key={group.categoryId}
                      group={group}
                      isExpanded={isExpanded}
                      onToggle={() => toggleCategory(group.categoryId)}
                      onEdit={onEdit}
                      onDelete={handleDeleteClick}
                      formatCurrency={formatCurrency}
                    />
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <ConfirmDeleteDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onConfirm={handleConfirmDelete}
        title="Excluir Gasto"
        description="Tem certeza que deseja excluir este gasto? Esta ação não pode ser desfeita."
      />
    </>
  );
}

// Extracted to avoid re-rendering all groups
function CategoryGroupRows({
  group, isExpanded, onToggle, onEdit, onDelete, formatCurrency,
}: {
  group: CategoryGroup;
  isExpanded: boolean;
  onToggle: () => void;
  onEdit: (e: Expense) => void;
  onDelete: (id: string) => void;
  formatCurrency: (v: number) => string;
}) {
  return (
    <>
      {/* Category header row */}
      <TableRow
        className="border-b border-border/30 bg-muted/40 cursor-pointer hover:bg-muted/60 transition-colors"
        onClick={onToggle}
      >
        <TableCell className="py-2 md:py-3 px-1">
          {isExpanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
          )}
        </TableCell>
        <TableCell className="text-xs md:text-sm py-2 md:py-3">
          <div className="flex items-center gap-1.5">
            <div
              className="w-2 h-2 md:w-2.5 md:h-2.5 rounded-full shrink-0 ring-2 ring-offset-1 ring-offset-card"
              style={{ backgroundColor: group.categoryColor, boxShadow: `0 0 8px ${group.categoryColor}40` }}
            />
            <span className="font-semibold truncate">{group.categoryName}</span>
          </div>
        </TableCell>
        <TableCell className="text-xs md:text-sm py-2 md:py-3">
          <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground">
            {group.count}
          </span>
        </TableCell>
        <TableCell className="hidden lg:table-cell" />
        <TableCell className="hidden sm:table-cell" />
        <TableCell className="text-right py-2 md:py-3">
          <span className="text-destructive font-bold text-xs md:text-sm px-1.5 py-0.5 rounded-md bg-destructive/10 whitespace-nowrap">
            -{formatCurrency(group.total)}
          </span>
        </TableCell>
        <TableCell />
      </TableRow>

      {/* Expanded individual expense rows */}
      {isExpanded && group.expenses
        .sort((a, b) => b.expense_date.localeCompare(a.expense_date))
        .map((expense, index) => (
        <TableRow
          key={expense.id}
          className={cn(
            "table-row-premium border-b border-border/20",
            index % 2 === 0 ? "bg-transparent" : "bg-muted/10"
          )}
        >
          <TableCell />
          <TableCell className="text-xs md:text-sm py-2 md:py-3 pl-6 md:pl-8">
            <span className="text-muted-foreground">
              {format(parseDateOnly(expense.expense_date), "dd/MM", { locale: ptBR })}
            </span>
          </TableCell>
          <TableCell />
          <TableCell className="text-xs md:text-sm hidden lg:table-cell text-muted-foreground">
            {expense.description}
          </TableCell>
          <TableCell className="py-2 md:py-3 hidden sm:table-cell">
            {isExpenseEffective(expense) ? (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs font-medium bg-success/20 text-success">
                <CheckCircle className="h-3 w-3" />
                <span className="hidden md:inline">Efetivado</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs font-medium bg-warning/20 text-warning">
                <Clock className="h-3 w-3" />
                <span className="hidden md:inline">Agendado</span>
              </span>
            )}
          </TableCell>
          <TableCell className="text-right py-2 md:py-3">
            <span className="text-destructive font-semibold text-xs md:text-sm">
              -{formatCurrency(Number(expense.amount))}
            </span>
          </TableCell>
          <TableCell className="text-right py-2 md:py-3">
            <div className="flex items-center justify-end gap-0.5 md:gap-1">
              <Button variant="ghost" size="icon" className="h-7 w-7 md:h-8 md:w-8 hover:bg-muted" onClick={() => onEdit(expense)}>
                <Pencil className="h-3.5 w-3.5 md:h-4 md:w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7 md:h-8 md:w-8 text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => onDelete(expense.id)}>
                <Trash2 className="h-3.5 w-3.5 md:h-4 md:w-4" />
              </Button>
            </div>
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

export const ExpensesTable = memo(ExpensesTableComponent);
