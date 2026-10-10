import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { parseDateOnly } from '@/lib/dateOnly';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CalendarIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Expense, ExpenseCategory } from '@/hooks/useExpenses';
import { useRascunho } from '@/hooks/useRascunho';

interface ExpenseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expense?: Expense | null;
  categories: ExpenseCategory[];
  onSubmit: (data: {
    category_id: string;
    description: string;
    amount: number;
    expense_date: string;
  }) => Promise<{ error: Error | null }>;
}

export function ExpenseDialog({
  open,
  onOpenChange,
  expense,
  categories,
  onSubmit,
}: ExpenseDialogProps) {
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState<Date>(new Date());
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Como o formulário fica sem nada digitado: os dados do gasto (ao editar) ou campos vazios (novo).
  const vazio = expense
    ? {
        categoryId: expense.category_id || '',
        description: expense.description,
        amount: String(expense.amount),
        data: expense.expense_date,
      }
    : { categoryId: '', description: '', amount: '', data: format(new Date(), 'yyyy-MM-dd') };

  // Rascunho automático: o que é digitado fica guardado no aparelho e volta se a página recarregar.
  const rascunho = useRascunho(
    open ? `gasto:${expense?.id ?? 'novo'}` : null,
    { categoryId, description, amount, data: format(date, 'yyyy-MM-dd') },
    vazio,
  );

  // Ao abrir a janela: preenche com o rascunho guardado, se houver; senão, com o "vazio" acima.
  useEffect(() => {
    if (!open) return;
    const v = rascunho.ler() ?? vazio;
    setCategoryId(v.categoryId);
    setDescription(v.description);
    setAmount(v.amount);
    setDate(parseDateOnly(v.data));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- "vazio" é recriado a cada tela; só importa ao abrir
  }, [expense, open, rascunho]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const { error } = await onSubmit({
      category_id: categoryId,
      description: description.trim(),
      amount: parseFloat(amount) || 0,
      expense_date: format(date, 'yyyy-MM-dd'),
    });

    setIsSubmitting(false);

    if (!error) {
      // Salvou de verdade: o rascunho não é mais necessário.
      rascunho.limpar();
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="font-display">
            {expense ? 'Editar Gasto' : 'Novo Gasto'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label>Categoria</Label>
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione uma categoria" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    <div className="flex items-center gap-2">
                      <div
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: category.color }}
                      />
                      {category.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Descrição</Label>
            <Input
              placeholder="Descrição do gasto"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label>Valor (R$)</Label>
            <Input
              type="number"
              step="0.01"
              placeholder="0,00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label>Data</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !date && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {format(date, "dd/MM/yyyy", { locale: ptBR })}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar
                  mode="single"
                  selected={date}
                  onSelect={(d) => d && setDate(d)}
                  locale={ptBR}
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            {/* Cancelar descarta o rascunho. Fechar no X, no Esc ou clicando fora mantém. */}
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                rascunho.limpar();
                onOpenChange(false);
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting || !categoryId || !description.trim()}>
              {isSubmitting ? 'Salvando...' : expense ? 'Salvar' : 'Criar'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
