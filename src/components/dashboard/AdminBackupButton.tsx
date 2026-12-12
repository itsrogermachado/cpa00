import { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

export function AdminBackupButton() {
  const { isAdmin, session } = useAuth();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  if (!isAdmin) return null;

  async function download() {
    if (busy || !session) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke('backup-export', {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (error) {
        if (error.context?.status === 413) throw new Error('Arquivos acima de 12 MiB. Exporte o banco e o Storage pelo Lovable.');
        throw new Error('Não foi possível ler todos os dados. Tente novamente.');
      }
      const tables = Object.entries(data?.tables ?? {});
      const files = Object.values(data?.storage ?? {});
      if (data?.version !== 2 || tables.length !== 21 || files.length !== 4 ||
          files.some(group => !Array.isArray(group)) || files.flat().length !== data.file_count ||
          tables.some(([name, rows]) => !Array.isArray(rows) || rows.length !== data.counts?.[name])) {
        throw new Error('Backup incompleto ou desatualizado. Download cancelado.');
      }

      const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `backup-00cpa-${new Date().toISOString().replace(/:/g, '-')}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      toast({
        title: 'Download do backup iniciado',
        description: `${data.counts.operations} operações, ${data.counts.cooperations} Coop/CPA e ${data.file_count} arquivos. Confira o JSON em Downloads.`,
      });
    } catch (error) {
      toast({ title: 'Erro ao exportar', variant: 'destructive',
        description: error instanceof Error ? error.message : 'Tente novamente.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button size="sm" variant="outline" disabled={busy || !session} onClick={download}
      title="Dados e arquivos do aplicativo. Para restaurar o banco completo, use o Lovable.">
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
      {busy ? 'Gerando backup…' : 'Backup'}
    </Button>
  );
}
