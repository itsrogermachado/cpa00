import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  BarChart3, PlusCircle, Wallet, BookOpen, Lightbulb, ArrowRight, Check,
  LayoutDashboard, Receipt, Users, Calculator, ShoppingBag, Package,
  Calendar, TrendingUp, Flame, Target, MessageCircle, Filter,
} from 'lucide-react';

interface OnboardingTutorialProps {
  open: boolean;
  onClose: () => void;
}

const steps = [
  {
    icon: LayoutDashboard,
    title: 'Bem-vindo ao seu Dashboard!',
    description: 'Este é seu centro de controle financeiro. No menu lateral (esquerda), você navega entre todas as funcionalidades. Vamos conhecer cada uma delas!',
    tip: '📌 No celular, use o menu hambúrguer no topo para navegar.',
  },
  {
    icon: Filter,
    title: 'Filtros de Data',
    description: 'No topo do dashboard, você encontra os filtros de período: Hoje, Esta semana, Este mês ou um intervalo personalizado. Todos os dados e gráficos se adaptam ao filtro selecionado.',
    tip: '📌 Localização: barra superior, logo abaixo do cabeçalho.',
  },
  {
    icon: TrendingUp,
    title: 'Cards de Métricas',
    description: 'Os cards no topo mostram: Lucro Líquido (verde), Total Gastos (vermelho), ROI (azul) e Total Investido. Os valores mudam conforme o filtro de data.',
    tip: '📌 Números grandes = seus indicadores principais. Verde = lucro, Vermelho = gastos.',
  },
  {
    icon: PlusCircle,
    title: 'Nova Operação',
    description: 'Clique no botão "Nova Operação" no cabeçalho para registrar um investimento. Preencha: valor investido, retorno, método utilizado e data. Simples e rápido!',
    tip: '📌 Localização: botão verde no canto superior direito.',
  },
  {
    icon: Receipt,
    title: 'Aba: Minhas Operações',
    description: 'Veja todas as operações registradas em uma tabela organizada. Você pode editar, excluir e filtrar por método. Mostra lucro bruto e ROI do período.',
    tip: '📌 Menu lateral → "Operações"',
  },
  {
    icon: Wallet,
    title: 'Aba: Controle de Gastos',
    description: 'Registre suas despesas organizadas por categorias (que você mesmo cria). O sistema desconta automaticamente dos seus lucros para calcular o saldo líquido.',
    tip: '📌 Menu lateral → "Gastos". Crie categorias personalizadas!',
  },
  {
    icon: Users,
    title: 'Aba: Coop + CPA',
    description: 'Gerencie suas cooperações e CPAs. Registre entradas e saídas de valores, e acompanhe o total acumulado de cada cooperação.',
    tip: '📌 Menu lateral → "Coop + CPA"',
  },
  {
    icon: Flame,
    title: 'Streaks e Heatmap',
    description: 'Na Visão Geral, o card de boas-vindas mostra seu streak de dias lucrativos consecutivos 🔥. O Heatmap estilo GitHub mostra seus resultados diários do mês — verde = lucro, vermelho = prejuízo.',
    tip: '📌 Localização: Visão Geral, abaixo dos cards de métricas.',
  },
  {
    icon: Target,
    title: 'Metas Financeiras',
    description: 'Defina metas diárias, semanais ou mensais de lucro. Uma barra de progresso mostra quanto falta para atingir cada meta. Ótimo para manter o foco!',
    tip: '📌 Localização: Visão Geral, seção de metas.',
  },
  {
    icon: BarChart3,
    title: 'Aba: Comparativo Mensal',
    description: 'Compare seu desempenho entre meses diferentes. Gráficos de barras mostram lucro, gastos e saldo líquido lado a lado para identificar tendências.',
    tip: '📌 Menu lateral → "Comparativo"',
  },
  {
    icon: BookOpen,
    title: 'Aba: Tutoriais de Métodos',
    description: 'Assista vídeos educativos sobre estratégias e métodos. Novos tutoriais são destacados com um badge de notificação no menu.',
    tip: '📌 Menu lateral → "Tutoriais" (badge vermelho = conteúdo novo!)',
  },
  {
    icon: Calculator,
    title: 'Aba: Calculadora Surebet',
    description: 'Ferramenta para calcular distribuição de stakes em surebets. Insira as odds e o investimento total, e o sistema calcula quanto apostar em cada resultado.',
    tip: '📌 Menu lateral → "Surebet"',
  },
  {
    icon: Users,
    title: 'Aba: Meu Time',
    description: 'Gerencie operadores do seu time. Como gerente, você pode ver as operações e lucros de cada membro que adicionou.',
    tip: '📌 Menu lateral → "Meu Time"',
  },
  {
    icon: Lightbulb,
    title: 'Assistente IA',
    description: 'No canto superior, clique no ícone de IA para conversar com o assistente inteligente. Ele analisa seus dados reais e oferece insights, dicas e estratégias personalizadas.',
    tip: '📌 Localização: ícone de IA na barra de filtros.',
  },
  {
    icon: Lightbulb,
    title: 'Assistente IA',
    description: 'No canto superior, clique no ícone de IA para conversar com o assistente inteligente. Ele analisa seus dados reais e oferece insights, dicas e estratégias personalizadas.',
    tip: '📌 Localização: ícone de IA na barra de filtros.',
  },
  {
    icon: MessageCircle,
    title: 'Sugestões e Feedback',
    description: 'Tem ideias para melhorar a plataforma? Use a aba "Sugestões" para enviar feedback. Nossa equipe responde cada sugestão!',
    tip: '📌 Menu lateral → "Sugestões". Pode ser anônimo!',
  },
];

export function OnboardingTutorial({ open, onClose }: OnboardingTutorialProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const isLast = currentStep === steps.length - 1;
  const step = steps[currentStep];
  const Icon = step.icon;

  const handleNext = () => {
    if (isLast) {
      localStorage.setItem('nova-era-onboarding-done', '1');
      onClose();
    } else {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) setCurrentStep(currentStep - 1);
  };

  const handleSkip = () => {
    localStorage.setItem('nova-era-onboarding-done', '1');
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleSkip()}>
      <DialogContent className="sm:max-w-lg dash-glass border-border">
        <DialogHeader>
          {/* Step counter */}
          <p className="text-center text-xs text-muted-foreground mb-2">
            Passo {currentStep + 1} de {steps.length}
          </p>

          <div className="flex items-center justify-center mb-3">
            <div className="p-3 rounded-xl bg-primary/10 border border-primary/20">
              <Icon className="w-8 h-8 text-primary" />
            </div>
          </div>
          <DialogTitle className="text-center text-lg font-display">
            {step.title}
          </DialogTitle>
          <DialogDescription className="text-center text-sm leading-relaxed">
            {step.description}
          </DialogDescription>
        </DialogHeader>

        {/* Tip box */}
        {step.tip && (
          <div className="mx-auto max-w-sm px-4 py-2.5 rounded-lg bg-primary/5 border border-primary/10 text-xs text-muted-foreground text-center">
            {step.tip}
          </div>
        )}

        {/* Step indicator - compact dots */}
        <div className="flex items-center justify-center gap-1 py-1 flex-wrap max-w-xs mx-auto">
          {steps.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrentStep(i)}
              className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer hover:opacity-80 ${
                i === currentStep
                  ? 'w-5 bg-primary'
                  : i < currentStep
                    ? 'w-1.5 bg-primary/50'
                    : 'w-1.5 bg-muted'
              }`}
            />
          ))}
        </div>

        <DialogFooter className="flex-row gap-2 sm:justify-between">
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={handleSkip} className="text-muted-foreground">
              Pular tudo
            </Button>
            {currentStep > 0 && (
              <Button variant="outline" size="sm" onClick={handlePrev}>
                Voltar
              </Button>
            )}
          </div>
          <Button size="sm" onClick={handleNext} className="gap-1.5">
            {isLast ? (
              <>
                Começar a usar! <Check className="w-4 h-4" />
              </>
            ) : (
              <>
                Próximo <ArrowRight className="w-4 h-4" />
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
