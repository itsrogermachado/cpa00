<div align="center">
  <img src="./public/pwa-192x192.png" width="88" alt="Ícone do 00 CPA" />
  <h1>00 CPA</h1>
  <p><strong>Gestão financeira de operações, cooperações e metas de equipe</strong></p>
  <p>Aplicação web instalável em produção · Desenvolvida por Roger Machado com apoio do ChatGPT e do Lovable</p>
  <p>
    <a href="https://cpa00.lovable.app"><strong>Abrir aplicativo</strong></a> ·
    <a href="#como-usei-o-chatgpt">Como usei o ChatGPT</a> ·
    <a href="#desenvolvimento-local">Executar localmente</a>
  </p>
  <p>
    <img alt="React 18" src="https://img.shields.io/badge/React-18-20232a?logo=react" />
    <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" />
    <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white" />
    <img alt="Web Push" src="https://img.shields.io/badge/PWA-Web%20Push-7c3aed" />
  </p>
</div>

## O projeto

Criei o 00 CPA para que operadores registrem investimentos e retornos pelo celular e gestores acompanhem o resultado da equipe. O painel reúne operações, despesas e lançamentos de Cooperação e CPA. Cada pessoa pode consultar o histórico por período e acompanhar metas diárias, semanais e mensais.

Um desafio do projeto foi representar registros que mudam ao longo do tempo. Se uma cooperação passa de R$ 100 para R$ 140, a atualização acrescenta **R$ 40** ao resultado do período. O histórico guarda essa diferença e o painel mostra o novo total do registro. Assim, o gestor consegue acompanhar tanto o movimento do dia quanto o valor acumulado.

| Perfil | O que pode fazer |
| --- | --- |
| Operador | Registrar operações, editar lançamentos, acompanhar despesas e receber avisos de metas. |
| Gestor | Consultar a atividade dos operadores vinculados, comparar resultados e receber um resumo diário. |
| Administrador | Acompanhar as visões individual e global e exportar dados e arquivos do aplicativo em JSON. |

## Como usei o ChatGPT

Sou **Roger Machado**, estudante de Engenharia de Software. Usei o ChatGPT de forma contínua no desenvolvimento do 00 CPA, desde a análise de relatos dos usuários até a implementação em TypeScript e SQL, a revisão de código, a criação de testes e a publicação no Lovable. Eu defini as regras de negócio com o cliente, priorizei as mudanças e decidi quando liberar cada versão.

### Um caso real de depuração

Na revisão das notificações, encontrei com o ChatGPT uma situação em que o celular podia anunciar uma meta concluída enquanto o painel ainda mostrava progresso parcial. Reproduzimos o problema com valores fictícios em uma semana que atravessava dois meses.

| Lançamento | Resultado do dia | Acumulado da semana |
| --- | ---: | ---: |
| Segunda-feira, 30 de novembro | R$ 80 | R$ 80 |
| Terça-feira, 1º de dezembro | R$ 30 | **R$ 110** |

O painel filtrava os lançamentos pelo mês antes de calcular a semana. O banco considerava a semana inteira. Com a correção, o painel mostra **R$ 110 na semana** e **R$ 30 em dezembro**. Adicionamos um teste para proteger essa regra na virada do mês. [Ver correção no PR #7](https://github.com/itsrogermachado/cpa00/pull/7) · [Ver testes do painel](./tests/dashboardQueries.test.cjs)

### Evolução registrada no GitHub

| Pull request | Problema investigado | Mudança implementada |
| --- | --- | --- |
| [#4 · Desempenho](https://github.com/itsrogermachado/cpa00/pull/4) | Ao trocar de período, o painel podia exibir valores da seleção anterior. | Consultas com limites de data e cache separado por período. |
| [#5 · Dados financeiros](https://github.com/itsrogermachado/cpa00/pull/5) | O histórico cresceu e os totais precisavam considerar registros além da primeira página. | Agregação no PostgreSQL e leitura paginada do histórico. |
| [#6 · Notificações e backup](https://github.com/itsrogermachado/cpa00/pull/6) | Operadores e gestores precisavam identificar cada evento rapidamente. O backup administrativo tinha cobertura parcial. | Formato único para os avisos, verificação do vínculo da equipe e exportação das 21 tabelas da aplicação com arquivos. |
| [#7 · Casos de borda](https://github.com/itsrogermachado/cpa00/pull/7) | Avisos silenciosos podiam falhar e algumas metas apareciam com progresso incorreto. | Correção das opções de vibração, cálculo semanal e detecção de metas já atingidas na criação. |

## Arquitetura

- **Interface** — React, TypeScript, Vite, Tailwind CSS e shadcn/ui. O [painel](./src/pages/Dashboard.tsx) usa TanStack Query para organizar as consultas por período.
- **Dados** — Lovable Cloud, Supabase e PostgreSQL. As [migrações SQL](./supabase/migrations) versionam cálculos, funções e gatilhos.
- **Notificações** — As [Edge Functions](./supabase/functions) enviam mensagens por Web Push. O [service worker](./public/sw-push.js) exibe o aviso e abre a área correspondente do aplicativo.
- **Backup** — A [exportação administrativa](./supabase/functions/backup-export) inclui dados operacionais e arquivos de até 12 MiB no total. A restauração da estrutura do banco e das contas de autenticação requer a exportação nativa do Lovable.

## Desenvolvimento local

Use Node.js 22 e npm. Para testar os fluxos autenticados, configure um ambiente de desenvolvimento com as tabelas e funções do projeto.

```bash
git clone https://github.com/itsrogermachado/cpa00.git
cd cpa00
npm install
```

Crie um arquivo `.env.local` na raiz com as credenciais públicas do ambiente de desenvolvimento.

```dotenv
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sua_chave_publicavel
```

Execute `npm run dev` e abra [localhost:8080](http://localhost:8080).

> [!IMPORTANT]
> O preview do Lovable e o aplicativo publicado compartilham o banco. Use respostas simuladas ou uma base isolada para testar gravações. Mantenha as chaves administrativas exclusivamente no servidor.

### Verificação

```bash
node --test tests/*.test.cjs
npx tsc -p tsconfig.app.json --noEmit
npm run build
```

Os testes cobrem [consultas e períodos](./tests/dashboardQueries.test.cjs), [mensagens e destinatários](./tests/notificationCopy.test.cjs) e [permissões e integridade do backup](./tests/adminBackup.test.cjs). A entrega de notificações na tela bloqueada requer validação em um aparelho com o aplicativo instalado e permissão de notificações.

---

**[Roger Machado](https://github.com/itsrogermachado)** · Engenharia de Software · [00 CPA em produção](https://cpa00.lovable.app)
