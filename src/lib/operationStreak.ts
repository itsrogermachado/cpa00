type Outcome = { invested_amount: number; return_amount: number };

// Lê apenas o começo da sequência, sem carregar o histórico completo nem os métodos.
export async function countOutcomeStreak(positive: boolean, fetchPage: (from: number, to: number) => PromiseLike<{ data: Outcome[] | null; error: unknown }>): Promise<number> {
  const pageSize = 100;
  let count = 0;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) throw error;
    const rows = data ?? [];
    for (const row of rows) {
      if ((Number(row.return_amount) - Number(row.invested_amount) >= 0) !== positive) return count;
      count++;
    }
    if (rows.length < pageSize) return count;
  }
}