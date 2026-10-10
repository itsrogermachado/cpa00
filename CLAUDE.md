# Projeto 00 CPA — regras específicas

Complementa o `CLAUDE.md` global. Aqui fica só o que vale para este projeto.

## Backend: Lovable Cloud (Supabase gerenciado pelo Lovable)
- Projeto real do banco: `jcwpzgbaoytqulffkicc` (o `dns-prefetch` do `index.html` aponta para um antigo).
- Secrets ficam em Cloud → Secrets, acessíveis só pelas Edge Functions. `service_role` nunca no
  código do navegador nem em `.env` versionado.
- Schema muda por migration em `supabase/migrations/`. Não editar à mão
  `src/integrations/supabase/client.ts` e `types.ts` (gerados). Antes de escrever schema, conferir
  o estado real em `types.ts`.
- O banco vivo já teve objetos que o repositório não mostrava (gatilhos, publicação de tempo real
  vazia). Antes de planejar mudança no backend, conferir o banco de verdade.
- SQL pelo `query_database` do Lovable roda o envio inteiro numa transação só: mandar a migration
  e o teste com rollback em envios separados e depois conferir que os objetos existem.
- **Edge functions não sobem pelo GitHub:** é preciso pedir "deploy" ao Lovable, o que gasta crédito.
  Avisar o Roger antes.
- Funções chamadas pelo banco conferem uma senha guardada no cofre (vault `team_notify_secret`),
  pela função `verificar_segredo_notificacao`.
- Função SECURITY DEFINER chamada só pelo agendador: tirar a permissão de execução de `anon`.
  Tabela de vínculo que dá acesso a dados de outra pessoa (ex.: `team_members`): o vínculo nasce
  no servidor, nunca por INSERT do cliente.

## App
- PWA em modo "prompt": a versão nova espera o clique em **Atualizar** (`src/components/UpdatePrompt.tsx`).
  Não voltar para `autoUpdate` nem checar versão a cada poucos segundos — era o "recarrega do nada".
- Rascunhos de formulário: `src/hooks/useRascunho.ts` (guarda no aparelho; Cancelar descarta).
- Ajustes de notificação ficam em `profiles.notification_settings` (JSON); o texto dos avisos
  sai de `src/lib/notificationCopy.ts`.
- Rodar: `npm run dev` (porta 8080). Não há testes automáticos no projeto.

## Testar no navegador sem tocar no banco real
- Interceptar `https://*.supabase.co/**` no Playwright e responder com dados falsos.
- Login falso: chave `sb-jcwpzgbaoytqulffkicc-auth-token` no localStorage.
- Janela de novidades já vista: `nova-era-changelog-seen` = versão atual (senão cobre os cliques).
