import { useState, useRef, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Camera, Trash2, User, Loader2, Settings2, Bell, RefreshCw, Send, Users, ChevronDown, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useProfile } from '@/hooks/useProfile';
import { useAuth } from '@/contexts/AuthContext';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  AjusteDoAviso,
  AJUSTES_PADRAO,
  AVISOS_PERSONALIZAVEIS,
  buildNotificationPayload,
  ETIQUETAS,
  NotifCtx,
  NotifEvent,
  NotificationSettings,
} from '@/lib/notificationCopy';
import { useRascunho } from '@/hooks/useRascunho';

// Tamanho máximo dos textos próprios (o celular corta textos longos na notificação).
const LIMITE = { titulo: 80, mensagem: 200 } as const;

// Pré-visualização de um aviso, desenhada como ele aparece no celular, com dados de exemplo
// e os ajustes atuais da pessoa (inclusive o que ainda está sendo digitado).
const NotificationPreview = ({ settings, evento, exemplo }: { settings: NotificationSettings; evento: NotifEvent; exemplo: NotifCtx }) => {
  const { user } = useAuth();
  const id = user?.id || 'preview';
  // O título automático é sorteado entre algumas frases. Para ele não trocar a cada letra digitada,
  // o sorteio só é refeito quando mudam as opções gerais (não os textos próprios).
  const { avisos: _textosProprios, ...opcoesGerais } = settings;
  const chaveOpcoes = JSON.stringify(opcoesGerais);
  const automatico = useMemo(
    () => buildNotificationPayload(evento, exemplo, id, opcoesGerais),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sorteia de novo só quando as opções gerais mudam
    [evento, id, chaveOpcoes],
  );
  const final = buildNotificationPayload(evento, exemplo, id, settings);
  const ajuste = settings.avisos?.[evento];
  const payload = {
    title: ajuste?.titulo?.trim() ? final.title : automatico.title,
    body: ajuste?.mensagem?.trim() ? final.body : automatico.body,
  };

  return (
    <div className="bg-[#1C1C1E] text-white p-3.5 rounded-2xl shadow-2xl border border-white/10 max-w-sm w-full mx-auto transition-all duration-300">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center shrink-0 border border-primary/20">
          <Bell className="h-4 w-4 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold truncate leading-tight">
              {payload.title}
            </h3>
                <span className="text-[10px] text-white/40 whitespace-nowrap">agora</span>
          </div>
          <p className="text-[11px] text-white/70 mt-0.5 whitespace-pre-wrap leading-relaxed">
            {payload.body}
          </p>
        </div>
      </div>
    </div>
  );
};


export default function Profile() {
  const navigate = useNavigate();
  const { profile, isLoading, isUpdating, updateProfile, uploadAvatar, removeAvatar, refetch } = useProfile();
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const push = usePushNotifications();
  const [isTesting, setIsTesting] = useState(false);

  // A pessoa é gestora se tem pelo menos um operador no time.
  // Só gestor vê os botões de "Alertas do time".
  const { data: isManager = false } = useQuery({
    queryKey: ['is-manager', user?.id],
    queryFn: async () => {
      const { count } = await supabase
        .from('team_members')
        .select('id', { count: 'exact', head: true })
        .eq('manager_id', user!.id);
      return (count ?? 0) > 0;
    },
    enabled: !!user,
  });
  const [isForcingUpdate, setIsForcingUpdate] = useState(false);

  const handleForceUpdate = async () => {
    setIsForcingUpdate(true);
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      toast.success('Cache limpo. Recarregando...');
      setTimeout(() => {
        window.location.href = `/dashboard?_refresh=${Date.now()}`;
      }, 600);
    } catch (e) {
      console.error('[force-update] failed', e);
      toast.error('Não foi possível forçar a atualização.');
      setIsForcingUpdate(false);
    }
  };

  const handleTestPush = async () => {
    if (!user) return;
    setIsTesting(true);
    try {
       // Confere também o vínculo da inscrição com a conta atual e exibe o motivo exato da falha.
       if (push.isSupported) {
         const result = await push.subscribe();
         if (!result.ok) {
           toast.error('Não foi possível ativar', { description: result.motivo, duration: 15000 });
           return;
         }
       }

       const payload = buildNotificationPayload(
         'op_profit',
         { methodName: 'Estratégia ABC', profit: 45.2, dailyTotal: 320.8, streak: 3 },
         user.id,
         // Usa os ajustes da tela (já com o que acabou de ser digitado).
         ajustes ?? undefined
       );

       const { data, error } = await supabase.functions.invoke('send-push-notification', {
         body: {
           user_id: user.id,
           title: payload.title,
           body: payload.body,
           url: payload.url,
           tag: payload.tag,
           silent: payload.silent,
           vibrate: payload.vibrate,
         },
       });

       if (error) throw error;

       const sent = (data as { sent?: number })?.sent ?? 0;
       if (sent > 0) {
         toast.success('Notificação de teste enviada!');
       } else {
         toast.warning('Nenhum dispositivo inscrito. Ative as notificações primeiro.');
       }
    } catch (e) {
      console.error('[push test] unexpected', e);
      toast.error('Erro inesperado ao testar notificação.');
    } finally {
      setIsTesting(false);
    }
  };

  const [fullName, setFullName] = useState('');
  const [hasChanges, setHasChanges] = useState(false);

  // Rascunho do nome: se a página recarregar antes de "Salvar alterações", o nome digitado volta.
  const rascunhoNome = useRascunho(profile ? 'perfil:nome' : null, fullName, profile?.full_name || '');

  // Quando o perfil chega do banco: preenche o nome (com o rascunho, se houver).
  // Antes isso rodava a cada mudança no perfil e apagava o nome que estava sendo digitado
  // (por exemplo, ao trocar a foto ou mexer numa notificação).
  useEffect(() => {
    if (!profile) return;
    setFullName(rascunhoNome.ler() ?? profile.full_name ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao carregar o perfil (rascunhoNome nasce nesse momento)
  }, [rascunhoNome]);

  // ---------- Notificações ----------
  // Ajustes de notificação mostrados na tela. Começam com o que está salvo no perfil e são
  // gravados sozinhos no banco meio segundo depois de cada mudança (não há botão de salvar).
  const [ajustes, setAjustes] = useState<NotificationSettings | null>(null);
  const [statusAjustes, setStatusAjustes] = useState<'salvando' | 'salvo' | 'erro' | null>(null);
  const [avisoAberto, setAvisoAberto] = useState<NotifEvent | null>(null);
  const pendente = useRef<NotificationSettings | null>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout>>();
  // Último campo de texto tocado (título ou mensagem): é onde a etiqueta tocada entra.
  const ultimoCampo = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (profile && !ajustes) {
      setAjustes({ ...AJUSTES_PADRAO, ...((profile.notification_settings as NotificationSettings) || {}) });
    }
  }, [profile, ajustes]);

  // Grava no banco sem aviso na tela (o "Salvo" no topo do cartão já mostra o resultado).
  const gravarAjustes = async (valor: NotificationSettings) => {
    pendente.current = null;
    const { error } = await updateProfile({ notification_settings: valor }, { silencioso: true });
    setStatusAjustes(error ? 'erro' : 'salvo');
  };

  // Toda mudança passa por aqui: atualiza a tela na hora e agenda a gravação.
  // Se a pessoa mexer de novo antes de meio segundo, a gravação espera (grava uma vez só).
  const mudarAjustes = (novo: NotificationSettings) => {
    setAjustes(novo);
    pendente.current = novo;
    setStatusAjustes('salvando');
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => {
      if (pendente.current) gravarAjustes(pendente.current);
    }, 500);
  };

  // Saindo do Perfil antes desse meio segundo: grava na hora o que faltou.
  useEffect(
    () => () => {
      clearTimeout(temporizador.current);
      if (pendente.current) gravarAjustes(pendente.current);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- roda só ao sair da página
    [],
  );

  // Liga/desliga uma opção geral (ex.: mostrar o valor no título). Sem escolha anterior = ligada.
  const alternarOpcao = (
    chave: 'show_profit' | 'show_daily_total' | 'show_method_name' | 'show_streak' | 'team_alerts' | 'team_edit_alerts' | 'team_daily_summary',
  ) => {
    if (!ajustes) return;
    mudarAjustes({ ...ajustes, [chave]: !(ajustes[chave] ?? true) });
  };

  // Muda um campo de um tipo de aviso (ligado, título, mensagem, sem som).
  const mudarAviso = (evento: NotifEvent, mudanca: Partial<AjusteDoAviso>) => {
    if (!ajustes) return;
    mudarAjustes({ ...ajustes, avisos: { ...ajustes.avisos, [evento]: { ...ajustes.avisos?.[evento], ...mudanca } } });
  };

  // Volta um aviso ao texto e ao som automáticos (continua ligado ou desligado como estava).
  const restaurarAviso = (evento: NotifEvent) => {
    if (!ajustes) return;
    const { ligado } = ajustes.avisos?.[evento] ?? {};
    mudarAjustes({ ...ajustes, avisos: { ...ajustes.avisos, [evento]: ligado === false ? { ligado } : {} } });
  };

  // Coloca uma etiqueta (ex.: {valor}) onde o cursor estava no último campo tocado;
  // se nenhum campo foi tocado ainda, vai para o fim da mensagem.
  const inserirEtiqueta = (evento: NotifEvent, etiqueta: string) => {
    const el = ultimoCampo.current;
    const campo: 'titulo' | 'mensagem' = el?.name === `titulo-${evento}` ? 'titulo' : 'mensagem';
    const texto = ajustes?.avisos?.[evento]?.[campo] ?? '';
    const usaCursor = el?.name === `${campo}-${evento}`;
    const pos = usaCursor ? el!.selectionStart ?? texto.length : texto.length;
    const pedaco = `{${etiqueta}}`;
    const novo = (texto.slice(0, pos) + pedaco + texto.slice(pos)).slice(0, LIMITE[campo]);
    mudarAviso(evento, { [campo]: novo });
    // Devolve o foco ao campo, com o cursor logo depois da etiqueta.
    if (usaCursor) {
      requestAnimationFrame(() => {
        el!.focus();
        el!.setSelectionRange(pos + pedaco.length, pos + pedaco.length);
      });
    }
  };


  useEffect(() => {
    setHasChanges(fullName !== (profile?.full_name || ''));
  }, [fullName, profile?.full_name]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      return;
    }

    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      return;
    }

    await uploadAvatar(file);
  };

  const handleSave = async () => {
    if (!hasChanges) return;
    const { error } = await updateProfile({ full_name: fullName });
    // Nome salvo: o rascunho não é mais necessário.
    if (!error) rascunhoNome.limpar();
  };

  const getInitials = () => {
    if (profile?.full_name) {
      return profile.full_name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);
    }
    return user?.email?.[0]?.toUpperCase() || 'U';
  };


  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-2xl mx-auto p-4 sm:p-6 lg:p-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate('/dashboard')}
            className="shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Meu Perfil</h1>
            <p className="text-muted-foreground text-sm">Gerencie suas informações pessoais</p>
          </div>
        </div>

        {/* Profile Card */}
        <Card>
          <CardHeader>
            <CardTitle>Informações do Perfil</CardTitle>
            <CardDescription>
              Atualize seu nome e foto de perfil
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Avatar Section */}
            <div className="flex flex-col items-center gap-4">
              <div className="relative">
                <Avatar className="h-24 w-24 border-4 border-background shadow-lg">
                  <AvatarImage src={profile?.avatar_url || undefined} alt={profile?.full_name || 'Avatar'} />
                  <AvatarFallback className="text-2xl bg-primary/10 text-primary">
                    {getInitials()}
                  </AvatarFallback>
                </Avatar>
                <Button
                  size="icon"
                  variant="secondary"
                  className="absolute -bottom-1 -right-1 h-8 w-8 rounded-full shadow-md"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUpdating}
                >
                  <Camera className="h-4 w-4" />
                </Button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUpdating}
                >
                  <Camera className="h-4 w-4 mr-2" />
                  Alterar foto
                </Button>
                {profile?.avatar_url && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={removeAvatar}
                    disabled={isUpdating}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Remover
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                JPG, PNG ou GIF. Máximo 2MB.
              </p>
            </div>

            {/* Form Section */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">Nome completo</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="fullName"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Seu nome completo"
                    className="pl-10"
                    disabled={isUpdating}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email"
                  value={profile?.email || user?.email || ''}
                  disabled
                  className="bg-muted"
                />
                <p className="text-xs text-muted-foreground">
                  O e-mail não pode ser alterado.
                </p>
              </div>
            </div>

            {/* Save Button */}
            <div className="flex justify-end pt-4 border-t">
              <Button
                onClick={handleSave}
                disabled={!hasChanges || isUpdating}
              >
                {isUpdating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  'Salvar alterações'
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Cartão das notificações: quais avisos receber e como cada um aparece. Tudo salva sozinho. */}
        <Card className="mt-6 border-primary/20 bg-card/50 backdrop-blur-sm">
          <CardHeader className="space-y-3">
            <div className="space-y-1.5">
              <CardTitle className="flex items-center gap-2">
                <Settings2 className="h-5 w-5 text-primary" />
                Personalizar Notificações
              </CardTitle>
              <CardDescription>
                Escolha quais avisos receber e como cada um aparece. As mudanças são salvas sozinhas.
              </CardDescription>
            </div>
            <div className="flex items-center justify-between gap-2">
              {/* Situação do salvamento automático; leitores de tela anunciam a mudança. */}
              <span aria-live="polite" className={`text-xs ${statusAjustes === 'erro' ? 'text-destructive' : 'text-muted-foreground'}`}>
                {statusAjustes === 'salvando' && 'Salvando…'}
                {statusAjustes === 'salvo' && 'Salvo'}
                {statusAjustes === 'erro' && 'Não foi possível salvar. Mexa de novo para tentar.'}
              </span>
              {/* Só aceita o clique depois da preparação das notificações. */}
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-[10px] gap-1.5 font-semibold uppercase tracking-wider shrink-0"
                onClick={handleTestPush}
                disabled={isTesting || push.isPreparing}
              >
                {isTesting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                Testar Realtime
              </Button>
            </div>
          </CardHeader>

          {ajustes && (
            <CardContent className="space-y-6">
              {/* Lista de avisos: o interruptor liga/desliga; tocar no nome abre a personalização. */}
              <div>
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <Bell className="h-4 w-4 text-primary" />
                  Seus avisos
                </div>
                <div className="mt-1 divide-y divide-border/30">
                  {AVISOS_PERSONALIZAVEIS.map((aviso) => {
                    const ajuste = ajustes.avisos?.[aviso.evento] ?? {};
                    const ligado = ajuste.ligado !== false;
                    const personalizado = !!(ajuste.titulo?.trim() || ajuste.mensagem?.trim() || ajuste.sem_som !== undefined);
                    const aberto = avisoAberto === aviso.evento;
                    // "Sem som" mostra o que vale hoje: a escolha da pessoa ou o padrão do aviso.
                    const semSom = buildNotificationPayload(aviso.evento, aviso.exemplo, 'preview', ajustes).silent;
                    const idTitulo = `titulo-${aviso.evento}`;
                    const idMensagem = `mensagem-${aviso.evento}`;

                    return (
                      <div key={aviso.evento} className="py-3">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setAvisoAberto(aberto ? null : aviso.evento)}
                            aria-expanded={aberto}
                            className="flex flex-1 min-w-0 items-center gap-2 rounded-md py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <span className="min-w-0 flex-1">
                              <span className={`flex items-center gap-2 text-sm font-medium ${ligado ? 'text-foreground' : 'text-muted-foreground'}`}>
                                {aviso.nome}
                                {personalizado && (
                                  <Badge variant="secondary" className="h-5 px-1.5 text-[10px] font-medium">
                                    Personalizado
                                  </Badge>
                                )}
                              </span>
                              <span className="block text-xs text-muted-foreground">{aviso.descricao}</span>
                            </span>
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ${aberto ? 'rotate-180' : ''}`}
                            />
                          </button>
                          <Switch
                            checked={ligado}
                            onCheckedChange={(valor) => mudarAviso(aviso.evento, { ligado: valor })}
                            aria-label={`Receber aviso: ${aviso.nome}`}
                          />
                        </div>

                        {/* Personalização do aviso, aberta no próprio lugar (sem janela por cima). */}
                        {aberto && (
                          <div className="mt-3 space-y-4 rounded-xl bg-muted/30 p-3 sm:p-4">
                            {!ligado && (
                              <p className="text-xs text-muted-foreground">
                                Este aviso está desligado. Você pode deixar o texto pronto e ligar depois.
                              </p>
                            )}

                            <div className="space-y-1.5">
                              <Label htmlFor={idTitulo} className="text-xs">Título</Label>
                              <Input
                                id={idTitulo}
                                name={idTitulo}
                                value={ajuste.titulo ?? ''}
                                maxLength={LIMITE.titulo}
                                placeholder="Automático"
                                onFocus={(e) => (ultimoCampo.current = e.currentTarget)}
                                onChange={(e) => mudarAviso(aviso.evento, { titulo: e.target.value })}
                              />
                            </div>

                            <div className="space-y-1.5">
                              <Label htmlFor={idMensagem} className="text-xs">Mensagem</Label>
                              <Textarea
                                id={idMensagem}
                                name={idMensagem}
                                value={ajuste.mensagem ?? ''}
                                maxLength={LIMITE.mensagem}
                                rows={2}
                                placeholder="Automática"
                                onFocus={(e) => (ultimoCampo.current = e.currentTarget)}
                                onChange={(e) => mudarAviso(aviso.evento, { mensagem: e.target.value })}
                              />
                            </div>

                            {/* Etiquetas: tocar coloca no texto; na hora do aviso viram o valor real. */}
                            <div className="space-y-2">
                              <div className="flex flex-wrap gap-1.5">
                                {aviso.etiquetas.map((etiqueta) => (
                                  <button
                                    key={etiqueta}
                                    type="button"
                                    onClick={() => inserirEtiqueta(aviso.evento, etiqueta)}
                                    title={ETIQUETAS[etiqueta]}
                                    aria-label={`Inserir ${ETIQUETAS[etiqueta]}`}
                                    className="min-h-8 rounded-md border border-primary/40 bg-background/60 px-2 font-mono text-xs text-foreground transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                  >
                                    {`{${etiqueta}}`}
                                  </button>
                                ))}
                              </div>
                              <p className="text-[11px] leading-relaxed text-muted-foreground">
                                Toque numa etiqueta para colocá-la no texto: {aviso.etiquetas.map((e) => `{${e}} = ${ETIQUETAS[e]}`).join('; ')}.
                                Campo vazio usa o texto automático.
                              </p>
                            </div>

                            <div className="flex items-center justify-between gap-3">
                              <div className="space-y-0.5">
                                <Label htmlFor={`som-${aviso.evento}`} className="text-sm font-medium">Sem som</Label>
                                <p className="text-xs text-muted-foreground">Chega sem tocar e sem vibrar</p>
                              </div>
                              <Switch
                                id={`som-${aviso.evento}`}
                                checked={semSom}
                                onCheckedChange={(valor) => mudarAviso(aviso.evento, { sem_som: valor })}
                              />
                            </div>

                            <div className="space-y-2">
                              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold font-display">
                                Como vai chegar (exemplo)
                              </span>
                              <NotificationPreview settings={ajustes} evento={aviso.evento} exemplo={aviso.exemplo} />
                            </div>

                            {personalizado && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-8 gap-1.5 text-xs text-muted-foreground"
                                onClick={() => restaurarAviso(aviso.evento)}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Voltar ao automático
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Opções do texto automático: valem para os avisos sem texto próprio. */}
              <div className="pt-4 border-t border-border/20 space-y-6">
                <div className="space-y-0.5">
                  <div className="text-sm font-medium text-foreground">Texto automático</div>
                  <p className="text-xs text-muted-foreground">Vale para os avisos em que você não escreveu um texto próprio.</p>
                </div>
                {([
                  ['show_profit', 'Mostrar Lucro/Valor', 'Exibe o valor da operação no título'],
                  ['show_daily_total', 'Mostrar Total do Dia', 'Exibe o acumulado do dia no alerta'],
                  ['show_method_name', 'Mostrar Nome do Método', 'Exibe o nome da estratégia utilizada'],
                  ['show_streak', 'Mostrar Sequência (Streak)', 'Informa quantos Greens/Reds seguidos'],
                ] as const).map(([chave, nome, descricao]) => (
                  <div key={chave} className="flex items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <Label htmlFor={`opcao-${chave}`} className="text-sm font-medium">{nome}</Label>
                      <p className="text-xs text-muted-foreground font-display">{descricao}</p>
                    </div>
                    <Switch
                      id={`opcao-${chave}`}
                      checked={ajustes[chave] ?? true}
                      onCheckedChange={() => alternarOpcao(chave)}
                    />
                  </div>
                ))}
              </div>

              {/* Alertas do time: só aparece para quem é gestor (tem pelo menos um operador). */}
              {isManager && (
                <div className="pt-4 border-t border-border/20 space-y-6">
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <Users className="h-4 w-4 text-primary" />
                    Alertas do time
                  </div>
                  {([
                    ['team_alerts', 'Operações e cooperações do time', 'Push quando um operador lança operação, cooperação ou CPA'],
                    ['team_edit_alerts', 'Edições e exclusões', 'Push quando um operador edita ou apaga um lançamento'],
                    ['team_daily_summary', 'Resumo diário do time', 'Push às 23h com o resultado do dia do time'],
                  ] as const).map(([chave, nome, descricao]) => (
                    <div key={chave} className="flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <Label htmlFor={`opcao-${chave}`} className="text-sm font-medium">{nome}</Label>
                        <p className="text-xs text-muted-foreground font-display">{descricao}</p>
                      </div>
                      <Switch
                        id={`opcao-${chave}`}
                        checked={ajustes[chave] ?? true}
                        onCheckedChange={() => alternarOpcao(chave)}
                      />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          )}
        </Card>

        {/* System Settings Card */}
        <Card className="mt-6 border-border/40 bg-card/50">
          <CardHeader>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <RefreshCw className="h-4 w-4 text-muted-foreground" />
              Sistema & Cache
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-muted/30 border border-border/20">
              <div className="space-y-1">
                <p className="text-xs font-medium text-foreground">Forçar Atualização</p>
                <p className="text-[10px] text-muted-foreground">Limpa o cache do navegador e força o download da versão mais recente do app.</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleForceUpdate}
                disabled={isForcingUpdate}
                className="h-8 text-xs shrink-0"
              >
                {isForcingUpdate ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Limpar Cache'}
              </Button>
            </div>
            <p className="text-[10px] text-center text-muted-foreground">Versão do App: 2.11.0</p>
          </CardContent>
        </Card>

      </div>
    </div>
  );
}
