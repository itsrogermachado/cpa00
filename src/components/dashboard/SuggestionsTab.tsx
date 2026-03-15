import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useSuggestions, Suggestion } from '@/hooks/useSuggestions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Lightbulb, Send, MessageCircle, Trash2, Clock, CheckCircle, XCircle, Eye } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const statusConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  pending: { label: 'Pendente', color: 'bg-yellow-500/15 text-yellow-600 border-yellow-500/30', icon: <Clock className="h-3 w-3" /> },
  in_review: { label: 'Em Análise', color: 'bg-blue-500/15 text-blue-600 border-blue-500/30', icon: <Eye className="h-3 w-3" /> },
  approved: { label: 'Aprovada', color: 'bg-green-500/15 text-green-600 border-green-500/30', icon: <CheckCircle className="h-3 w-3" /> },
  implemented: { label: 'Implementada', color: 'bg-success/15 text-success border-success/30', icon: <CheckCircle className="h-3 w-3" /> },
  rejected: { label: 'Rejeitada', color: 'bg-red-500/15 text-red-600 border-red-500/30', icon: <XCircle className="h-3 w-3" /> },
};

export function SuggestionsTab() {
  const { isAdmin } = useAuth();
  const { suggestions, isLoading, createSuggestion, respondSuggestion, deleteSuggestion } = useSuggestions();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Admin respond dialog
  const [respondDialog, setRespondDialog] = useState<Suggestion | null>(null);
  const [adminResponse, setAdminResponse] = useState('');
  const [adminStatus, setAdminStatus] = useState('in_review');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setSubmitting(true);
    try {
      await createSuggestion({ title: title.trim(), description: description.trim(), is_anonymous: isAnonymous });
      setTitle('');
      setDescription('');
      setIsAnonymous(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRespond = async () => {
    if (!respondDialog) return;
    await respondSuggestion(respondDialog.id, adminResponse, adminStatus);
    setRespondDialog(null);
    setAdminResponse('');
  };

  const openRespondDialog = (s: Suggestion) => {
    setRespondDialog(s);
    setAdminResponse(s.admin_response || '');
    setAdminStatus(s.status === 'pending' ? 'in_review' : s.status);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Submit form */}
      <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Lightbulb className="h-5 w-5 text-yellow-500" />
            Enviar Sugestão
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="sug-title">Título</Label>
              <Input
                id="sug-title"
                placeholder="Ex: Adicionar gráfico de pizza"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={100}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sug-desc">Descrição</Label>
              <Textarea
                id="sug-desc"
                placeholder="Descreva sua sugestão em detalhes..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                maxLength={1000}
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Switch id="anonymous" checked={isAnonymous} onCheckedChange={setIsAnonymous} />
                <Label htmlFor="anonymous" className="text-sm text-muted-foreground cursor-pointer">
                  Enviar anonimamente
                </Label>
              </div>
              <Button type="submit" disabled={submitting || !title.trim() || !description.trim()} size="sm">
                <Send className="h-4 w-4 mr-1" />
                Enviar
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Suggestions list */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          {isAdmin ? 'Todas as Sugestões' : 'Minhas Sugestões'} ({suggestions.length})
        </h3>

        {isLoading && <p className="text-sm text-muted-foreground">Carregando...</p>}

        {!isLoading && suggestions.length === 0 && (
          <Card className="border-dashed border-border/40">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <Lightbulb className="h-10 w-10 text-muted-foreground/40 mb-3" />
              <p className="text-sm text-muted-foreground">Nenhuma sugestão ainda.</p>
              <p className="text-xs text-muted-foreground/60 mt-1">Seja o primeiro a enviar uma ideia!</p>
            </CardContent>
          </Card>
        )}

        {suggestions.map((s: any) => {
          const st = statusConfig[s.status] || statusConfig.pending;
          return (
            <Card key={s.id} className="border-border/40 bg-card/60 backdrop-blur-sm">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-sm truncate">{s.title}</h4>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {isAdmin && !s.is_anonymous && s.profile?.full_name
                        ? s.profile.full_name
                        : s.is_anonymous
                        ? 'Anônimo'
                        : 'Você'}
                      {' · '}
                      {format(new Date(s.created_at), "dd MMM yyyy 'às' HH:mm", { locale: ptBR })}
                    </p>
                  </div>
                  <Badge variant="outline" className={`${st.color} text-[10px] flex items-center gap-1 shrink-0`}>
                    {st.icon}
                    {st.label}
                  </Badge>
                </div>

                <p className="text-sm text-foreground/80 whitespace-pre-wrap">{s.description}</p>

                {s.admin_response && (
                  <div className="bg-muted/50 rounded-lg p-3 border border-border/30">
                    <p className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
                      <MessageCircle className="h-3 w-3" /> Resposta da equipe
                    </p>
                    <p className="text-sm text-foreground/80 whitespace-pre-wrap">{s.admin_response}</p>
                  </div>
                )}

                {isAdmin && (
                  <div className="flex items-center gap-2 pt-1">
                    <Button variant="outline" size="sm" onClick={() => openRespondDialog(s)} className="text-xs">
                      <MessageCircle className="h-3 w-3 mr-1" />
                      Responder
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteSuggestion(s.id)}
                      className="text-xs text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Admin respond dialog */}
      <Dialog open={!!respondDialog} onOpenChange={(o) => !o && setRespondDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Responder Sugestão</DialogTitle>
          </DialogHeader>
          {respondDialog && (
            <div className="space-y-4">
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="font-medium text-sm">{respondDialog.title}</p>
                <p className="text-xs text-muted-foreground mt-1">{respondDialog.description}</p>
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={adminStatus} onValueChange={setAdminStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="in_review">Em Análise</SelectItem>
                    <SelectItem value="approved">Aprovada</SelectItem>
                    <SelectItem value="implemented">Implementada</SelectItem>
                    <SelectItem value="rejected">Rejeitada</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Resposta (opcional)</Label>
                <Textarea
                  value={adminResponse}
                  onChange={(e) => setAdminResponse(e.target.value)}
                  placeholder="Escreva uma resposta..."
                  rows={3}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRespondDialog(null)}>Cancelar</Button>
            <Button onClick={handleRespond}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
