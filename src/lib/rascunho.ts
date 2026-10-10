// Rascunhos: o que a pessoa está digitando num formulário fica guardado no próprio aparelho
// (no "localStorage", um pequeno armazenamento do navegador que sobrevive a recarregar a página).
// Assim, se a página recarregar no meio do preenchimento, nada se perde.
//
// Cada rascunho é guardado com o id do usuário no nome, para uma conta nunca ver o rascunho de outra
// no mesmo aparelho. Rascunho com mais de 7 dias é descartado.

const PREFIXO = 'rascunho:';
const VALIDADE_MS = 7 * 24 * 60 * 60 * 1000;

// Monta o nome do rascunho no armazenamento. Ex.: "rascunho:<id-do-usuario>:operacao:nova".
export const chaveDoRascunho = (userId: string, nome: string) => `${PREFIXO}${userId}:${nome}`;

// Lê um rascunho. Devolve null se não existe, se está vencido ou se o navegador bloqueia o armazenamento
// (aba anônima, por exemplo) — nesse caso o app só segue sem rascunho, sem erro.
export function lerRascunho<T>(chave: string): T | null {
  try {
    const bruto = localStorage.getItem(chave);
    if (!bruto) return null;
    const { t, v } = JSON.parse(bruto) as { t: number; v: T };
    if (Date.now() - t > VALIDADE_MS) {
      localStorage.removeItem(chave);
      return null;
    }
    return v;
  } catch {
    return null;
  }
}

// Guarda (ou substitui) um rascunho, junto com a hora em que foi salvo.
export function salvarRascunho<T>(chave: string, valores: T) {
  try {
    localStorage.setItem(chave, JSON.stringify({ t: Date.now(), v: valores }));
  } catch {
    // Armazenamento cheio ou bloqueado: sem rascunho, o formulário continua funcionando.
  }
}

// Apaga um rascunho (depois de salvar de verdade, ou quando a pessoa cancela).
export function apagarRascunho(chave: string) {
  try {
    localStorage.removeItem(chave);
  } catch {
    // Nada a fazer.
  }
}

// Apaga todos os rascunhos de uma conta. Usado ao sair da conta, para não deixar
// valores digitados guardados num aparelho que outra pessoa pode usar.
export function apagarRascunhosDoUsuario(userId: string) {
  try {
    const inicio = `${PREFIXO}${userId}:`;
    Object.keys(localStorage)
      .filter((k) => k.startsWith(inicio))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // Nada a fazer.
  }
}
