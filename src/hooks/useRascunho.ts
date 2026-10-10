import { useEffect, useMemo, useRef } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { apagarRascunho, chaveDoRascunho, lerRascunho, salvarRascunho } from '@/lib/rascunho';

/**
 * Salva sozinho, a cada letra digitada, o que está num formulário — para não perder nada
 * se a página recarregar.
 *
 * - `nome`: identifica o formulário (ex.: "operacao:nova", "operacao:<id>").
 *   Use null enquanto o formulário está fechado: aí nada é salvo.
 * - `valores`: o que está no formulário agora (só dados simples: texto, número, true/false).
 * - `vazio`: como o formulário fica sem nada digitado (para edição: os valores originais do registro).
 *   Se a pessoa apagar tudo e voltar a esse estado, o rascunho é apagado.
 * - `avisar`: mostra "Rascunho recuperado" quando o formulário traz de volta um rascunho (padrão: sim).
 *
 * Devolve `ler()` (o formulário chama ao abrir para trazer o rascunho de volta) e
 * `limpar()` (chamar depois de salvar de verdade ou quando a pessoa clica em Cancelar).
 */
export function useRascunho<T>(nome: string | null, valores: T, vazio: T, avisar = true) {
  const { user } = useAuth();
  const chave = user && nome ? chaveDoRascunho(user.id, nome) : null;

  // Os valores viram texto para comparar "mudou ou não" de forma simples.
  const atual = JSON.stringify(valores);
  const base = JSON.stringify(vazio);
  const chaveAnterior = useRef<string | null>(null);

  // A cada mudança no formulário aberto: guarda o rascunho (ou apaga, se voltou ao "vazio").
  useEffect(() => {
    if (!chave) {
      chaveAnterior.current = null;
      return;
    }
    // Logo que o formulário abre, ele ainda mostra o que tinha da última vez — o próprio formulário
    // limpa os campos ou devolve o rascunho logo em seguida. Essa primeira passada não é digitação: pula.
    if (chaveAnterior.current !== chave) {
      chaveAnterior.current = chave;
      return;
    }
    if (atual === base) apagarRascunho(chave);
    else salvarRascunho(chave, JSON.parse(atual));
  }, [chave, atual, base]);

  // ler/limpar só mudam quando muda o formulário (a chave), para poderem entrar
  // na lista de dependências dos efeitos de quem usa sem rodar a cada letra.
  return useMemo(
    () => ({
      ler: (): T | null => {
        if (!chave) return null;
        const salvo = lerRascunho<T>(chave);
        if (salvo && avisar) {
          toast('Rascunho recuperado', { description: 'O que você tinha digitado voltou para o formulário.' });
        }
        return salvo;
      },
      limpar: () => {
        if (chave) apagarRascunho(chave);
      },
    }),
    [chave, avisar],
  );
}
