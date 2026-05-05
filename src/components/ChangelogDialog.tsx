import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Sparkles, ShieldCheck, Download, ShoppingBag, Bug, ChevronDown, ChevronUp } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  changes: {
    icon: 'feature' | 'fix' | 'improvement' | 'security' | 'store';
    text: string;
  }[];
}

const CHANGELOG: ChangelogEntry[] = [
  {
    version: '2.11.0',
    date: '17/03/2026',
    title: 'Dashboard Personalizável',
    changes: [
      { icon: 'feature', text: 'Dashboard personalizável — arraste e reorganize widgets na aba Visão Geral' },
      { icon: 'feature', text: 'Mostrar/ocultar widgets individuais (Metas, Heatmap, Evolução, etc.)' },
      { icon: 'feature', text: 'Salvar e alternar entre layouts personalizados' },
      { icon: 'improvement', text: 'Novo widget Evolução do Lucro disponível na visão geral' },
      { icon: 'improvement', text: 'Botão Personalizar com painel lateral intuitivo' },
    ],
  },
  {
    version: '2.10.0',
    date: '16/03/2026',
    title: 'Calculadora Aprimorada',
    changes: [
      { icon: 'feature', text: 'Novo Modo de Investimento Total — defina o valor total e as stakes são distribuídas automaticamente entre as casas' },
      { icon: 'feature', text: 'Opção de tipo de investimento: Saldo Real ou Freebet no modo total' },
      { icon: 'improvement', text: 'Redistribuição automática de stakes ao alterar odds ou valor total' },
      { icon: 'improvement', text: 'Interface mais compacta e responsiva com grid adaptativo até 10 casas' },
    ],
  },
];

const CHANGELOG_VERSION_KEY = 'nova-era-changelog-seen';

const iconMap = {
  feature: <Sparkles className="h-4 w-4 text-emerald-500" />,
  fix: <Bug className="h-4 w-4 text-amber-500" />,
  improvement: <Download className="h-4 w-4 text-blue-400" />,
  security: <ShieldCheck className="h-4 w-4 text-red-400" />,
  store: <ShoppingBag className="h-4 w-4 text-purple-400" />,
};

const labelMap = {
  feature: 'Novo',
  fix: 'Correção',
  improvement: 'Melhoria',
  security: 'Segurança',
  store: 'Loja',
};

const labelColorMap = {
  feature: 'bg-emerald-500/15 text-emerald-500',
  fix: 'bg-amber-500/15 text-amber-500',
  improvement: 'bg-blue-400/15 text-blue-400',
  security: 'bg-red-400/15 text-red-400',
  store: 'bg-purple-400/15 text-purple-400',
};

function ChangelogEntryCard({ entry }: { entry: ChangelogEntry }) {
  return (
    <div className="space-y-3">
      {entry.changes.map((change, i) => (
        <div key={i} className="flex items-start gap-3 p-2.5 rounded-lg bg-muted/30 border border-border/20">
          <div className="mt-0.5 shrink-0">{iconMap[change.icon]}</div>
          <div className="flex-1 min-w-0">
            <span className={`inline-block text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-md mb-1 ${labelColorMap[change.icon]}`}>
              {labelMap[change.icon]}
            </span>
            <p className="text-sm text-foreground/90 leading-relaxed">{change.text}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ChangelogDialog() {
  const [open, setOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const latestVersion = CHANGELOG[0]?.version;
  const olderVersions = CHANGELOG.slice(1);

  useEffect(() => {
    const seenVersion = localStorage.getItem(CHANGELOG_VERSION_KEY);
    if (seenVersion !== latestVersion) {
      const timer = setTimeout(() => setOpen(true), 1500);
      return () => clearTimeout(timer);
    }
  }, [latestVersion]);

  const handleClose = () => {
    localStorage.setItem(CHANGELOG_VERSION_KEY, latestVersion);
    setOpen(false);
    setShowHistory(false);
  };

  const latest = CHANGELOG[0];
  if (!latest) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); else setOpen(true); }}>
      <DialogContent className="sm:max-w-md border-border/40 bg-card/95 backdrop-blur-xl">
        <DialogHeader>
          <div className="flex items-center gap-2 mb-1">
            <div className="flex items-center justify-center h-8 w-8 rounded-lg bg-emerald-500/15">
              <Sparkles className="h-4 w-4 text-emerald-500" />
            </div>
            <div>
              <DialogTitle className="text-lg font-display">Novidades 🎉</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                v{latest.version} — {latest.date}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <ScrollArea className="max-h-[50vh] pr-3">
          <ChangelogEntryCard entry={latest} />

          {olderVersions.length > 0 && (
            <div className="mt-4">
              <button
                onClick={() => setShowHistory(!showHistory)}
                className="flex items-center gap-2 w-full text-xs font-medium text-muted-foreground hover:text-foreground transition-colors py-2"
              >
                {showHistory ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                {showHistory ? 'Ocultar histórico' : `Ver histórico completo`}
              </button>

              {showHistory && (
                <div className="space-y-5 mt-2">
                  {olderVersions.map((entry) => (
                    <div key={entry.version}>
                      <div className="flex items-center gap-2 mb-2 pb-1 border-b border-border/20">
                        <span className="text-xs font-semibold text-muted-foreground">
                          v{entry.version} — {entry.date}
                        </span>
                      </div>
                      <ChangelogEntryCard entry={entry} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </ScrollArea>

        <Button onClick={handleClose} className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-display font-semibold rounded-xl">
          Entendi, vamos lá! 🚀
        </Button>
      </DialogContent>
    </Dialog>
  );
}