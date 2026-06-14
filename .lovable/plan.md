## Situação atual

O backend (Lovable Cloud / banco de dados) está, neste momento, **não respondendo a queries** — `select 1` e métricas do DB retornam timeout. O status geral aparece como "healthy", mas a instância de Postgres está sobrecarregada ou em recuperação. Isso explica por que o botão "Entrando..." fica preso: a chamada `auth.signInWithPassword` depende do `auth.users`, e o request fica pendurado sem resposta.

Isso **não é um bug do código** — mas o app não tem proteção contra esse tipo de cenário, então o usuário fica sem feedback.

## O que vou fazer

### 1. Tornar o login resiliente (frontend)

Em `src/components/landing/InlineLoginPanel.tsx` (função `handleLogin`):

- Envolver `signIn(email, password)` em uma `Promise.race` contra um timeout de **15 segundos**.
- Se o timeout estourar antes da resposta, exibir mensagem amigável no `authError`:
  > "O servidor está demorando para responder. Tente novamente em alguns instantes."
- Liberar `isSubmitting` (botão volta para "Entrar") para o usuário poder tentar de novo.

Aplicar a mesma proteção em `handleSignup` (mesmo arquivo).

### 2. Diagnóstico contínuo (sem código)

Depois de aplicar o fix, vou rodar novamente:
- `supabase--cloud_status`
- `supabase--read_query` com `select 1`
- `supabase--db_health`

Para confirmar quando o banco voltar a responder e te avisar.

### 3. Recomendação ao usuário (se a lentidão persistir)

Se após alguns minutos o problema continuar, indicar:
- Abrir **Backend → Advanced settings → Upgrade instance** para aumentar a capacidade da instância do Cloud, caso a lentidão seja por carga.

## Fora de escopo

- Não vou mexer em código de autenticação, RLS, schema ou edge functions.
- Não vou alterar fluxos do dashboard, notificações ou botão de instalar.
- Apenas o frontend do painel de login recebe o timeout/feedback.
