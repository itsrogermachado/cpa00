import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Pencil, Trash2, Plus, Check, X, Tag } from 'lucide-react';
import { ExpenseCategory } from '@/hooks/useExpenses';
import { cn } from '@/lib/utils';

const PRESET_COLORS = [
  '#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6',
  '#EC4899', '#6B7280', '#14B8A6', '#F97316', '#06B6D4',
];

interface ExpenseCategoryManagerProps {
  categories: ExpenseCategory[];
  onCreateCategory: (name: string, color: string) => Promise<{ error: any }>;
  onUpdateCategory: (id: string, name: string, color: string) => Promise<{ error: any }>;
  onDeleteCategory: (id: string) => Promise<{ error: any }>;
}

export function ExpenseCategoryManager({
  categories,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
}: ExpenseCategoryManagerProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState(PRESET_COLORS[0]);
  const [saving, setSaving] = useState(false);

  const startAdd = () => {
    setIsAdding(true);
    setEditingId(null);
    setName('');
    setColor(PRESET_COLORS[0]);
  };

  const startEdit = (cat: ExpenseCategory) => {
    setIsAdding(false);
    setEditingId(cat.id);
    setName(cat.name);
    setColor(cat.color);
  };

  const cancel = () => {
    setIsAdding(false);
    setEditingId(null);
    setName('');
  };

  const save = async () => {
    if (!name.trim()) return;
    setSaving(true);
    if (editingId) {
      await onUpdateCategory(editingId, name.trim(), color);
    } else {
      await onCreateCategory(name.trim(), color);
    }
    setSaving(false);
    cancel();
  };

  return (
    <Card className="border-border/50 bg-card/80 backdrop-blur">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Tag className="h-4 w-4 text-primary" />
            Categorias de Gastos
          </CardTitle>
          {!isAdding && !editingId && (
            <Button size="sm" variant="outline" onClick={startAdd} className="gap-1 h-8 text-xs">
              <Plus className="h-3 w-3" /> Nova
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {/* Add/Edit Form */}
        {(isAdding || editingId) && (
          <div className="p-3 rounded-lg border border-border/50 bg-muted/30 space-y-3">
            <Input
              placeholder="Nome da categoria"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="text-sm h-9"
              autoFocus
            />
            <div className="flex flex-wrap gap-1.5">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={cn(
                    "w-6 h-6 rounded-full transition-all border-2",
                    color === c ? "border-foreground scale-110" : "border-transparent opacity-60 hover:opacity-100"
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={save} disabled={saving || !name.trim()} className="gap-1 h-8 text-xs">
                <Check className="h-3 w-3" /> {saving ? 'Salvando...' : 'Salvar'}
              </Button>
              <Button size="sm" variant="ghost" onClick={cancel} className="h-8 text-xs">
                <X className="h-3 w-3" /> Cancelar
              </Button>
            </div>
          </div>
        )}

        {/* Category List */}
        {categories.length === 0 && !isAdding ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            Nenhuma categoria criada. Clique em "Nova" para começar.
          </p>
        ) : (
          categories.map((cat) => (
            <div
              key={cat.id}
              className="flex items-center justify-between p-2.5 rounded-lg bg-muted/20 hover:bg-muted/40 transition-colors"
            >
              <div className="flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded-full ring-2 ring-offset-1 ring-offset-card"
                  style={{ backgroundColor: cat.color, boxShadow: `0 0 8px ${cat.color}40` }}
                />
                <span className="text-sm font-medium">{cat.name}</span>
              </div>
              <div className="flex gap-0.5">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-primary"
                  onClick={() => startEdit(cat)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-destructive"
                  onClick={() => onDeleteCategory(cat.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
