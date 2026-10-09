import { useState, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Camera, Trash2, User, Loader2, Settings2, Bell, Eye, RefreshCw, Send, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useProfile } from '@/hooks/useProfile';
import { useAuth } from '@/contexts/AuthContext';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { buildNotificationPayload, NotificationSettings } from '@/lib/notificationCopy';

const NotificationPreview = ({ settings, isProfit }: { settings: NotificationSettings, isProfit: boolean }) => {
  const { user } = useAuth();
  const payload = buildNotificationPayload(
    isProfit ? 'op_profit' : 'op_loss',
    {
      methodName: 'Estratégia VIP',
      profit: isProfit ? 50.0 : -30.0,
      dailyTotal: 150.0,
      streak: 3
    },
    user?.id || 'preview',
    settings
  );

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
         profile?.notification_settings as unknown as NotificationSettings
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
  const [customProfitMessage, setCustomProfitMessage] = useState('');
  const [customProfitBody, setCustomProfitBody] = useState('');
  const [customLossMessage, setCustomLossMessage] = useState('');
  const [customLossBody, setCustomLossBody] = useState('');
  const [hasChanges, setHasChanges] = useState(false);


  useEffect(() => {
    if (profile?.full_name) {
      setFullName(profile.full_name);
    }
    if (profile?.notification_settings) {
       setCustomProfitMessage((profile.notification_settings as any).custom_profit_message || '');
       setCustomProfitBody((profile.notification_settings as any).custom_profit_body || '');
       setCustomLossMessage((profile.notification_settings as any).custom_loss_message || '');
       setCustomLossBody((profile.notification_settings as any).custom_loss_body || '');
    }
  }, [profile]);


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
    await updateProfile({ full_name: fullName });
  };

  const updateNotificationSettings = async (updates: Partial<NotificationSettings>) => {
    if (!profile) return;
    const current = (profile.notification_settings as any) || {
      show_profit: true,
      show_daily_total: true,
      show_streak: true,
      show_method_name: true,
      silent_on_loss: true,
    };
    await updateProfile({
      notification_settings: {
        ...current,
        ...updates,
      },
    });
  };

  const toggleSetting = (key: keyof NotificationSettings) => {
    const current = (profile?.notification_settings as any) || {
      show_profit: true,
      show_daily_total: true,
      show_streak: true,
      show_method_name: true,
      silent_on_loss: true,
    };
    // Opção que a pessoa nunca mexeu vale "ligada"; então o primeiro clique desliga.
    updateNotificationSettings({ [key]: !((current as Record<string, unknown>)[key] ?? true) });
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

        {/* Notification Settings Card */}
        <Card className="mt-6 border-primary/20 bg-card/50 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-primary" />
              Personalizar Notificações
            </CardTitle>
            <CardDescription className="flex items-center justify-between gap-2">
              Escolha o que deve aparecer nos alertas de operação
              {/* Só aceita o clique depois da preparação das notificações. */}
              <Button 
                variant="outline" 
                size="sm" 
                className="h-7 text-[10px] gap-1.5 font-semibold uppercase tracking-wider"
                onClick={handleTestPush}
                disabled={isTesting || push.isPreparing}
              >
                {isTesting ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Send className="h-3 w-3" />
                )}
                Testar Realtime
              </Button>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-sm font-medium">Mostrar Lucro/Valor</Label>
                <p className="text-xs text-muted-foreground font-display">Exibe o valor da operação no título</p>
              </div>
              <Switch
                checked={(profile?.notification_settings as any)?.show_profit ?? true}
                onCheckedChange={() => toggleSetting('show_profit')}
                disabled={isUpdating}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-sm font-medium">Mostrar Total do Dia</Label>
                <p className="text-xs text-muted-foreground font-display">Exibe o acumulado do dia no alerta</p>
              </div>
              <Switch
                checked={(profile?.notification_settings as any)?.show_daily_total ?? true}
                onCheckedChange={() => toggleSetting('show_daily_total')}
                disabled={isUpdating}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-sm font-medium">Mostrar Nome do Método</Label>
                <p className="text-xs text-muted-foreground font-display">Exibe o nome da estratégia utilizada</p>
              </div>
              <Switch
                checked={(profile?.notification_settings as any)?.show_method_name ?? true}
                onCheckedChange={() => toggleSetting('show_method_name')}
                disabled={isUpdating}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-sm font-medium">Mostrar Sequência (Streak)</Label>
                <p className="text-xs text-muted-foreground font-display">Informa quantos Greens/Reds seguidos</p>
              </div>
              <Switch
                checked={(profile?.notification_settings as any)?.show_streak ?? true}
                onCheckedChange={() => toggleSetting('show_streak')}
                disabled={isUpdating}
              />
            </div>

             <div className="flex items-center justify-between">
               <div className="space-y-0.5">
                 <Label className="text-sm font-medium">Silencioso em Derrotas (Red)</Label>
                 <p className="text-xs text-muted-foreground font-display">Reduz a vibração/som em operações negativas</p>
               </div>
               <Switch
                 checked={(profile?.notification_settings as any)?.silent_on_loss ?? true}
                 onCheckedChange={() => toggleSetting('silent_on_loss')}
                 disabled={isUpdating}
               />
             </div>

              {/* Alertas do time: só aparece para quem é gestor (tem pelo menos um operador). */}
              {isManager && (
                <div className="pt-4 border-t border-border/20 space-y-6">
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <Users className="h-4 w-4 text-primary" />
                    Alertas do time
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label className="text-sm font-medium">Operações e cooperações do time</Label>
                      <p className="text-xs text-muted-foreground font-display">Push quando um operador lança operação, cooperação ou CPA</p>
                    </div>
                    <Switch
                      checked={(profile?.notification_settings as any)?.team_alerts ?? true}
                      onCheckedChange={() => toggleSetting('team_alerts')}
                      disabled={isUpdating}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label className="text-sm font-medium">Edições e exclusões</Label>
                      <p className="text-xs text-muted-foreground font-display">Push quando um operador edita ou apaga um lançamento</p>
                    </div>
                    <Switch
                      checked={(profile?.notification_settings as any)?.team_edit_alerts ?? true}
                      onCheckedChange={() => toggleSetting('team_edit_alerts')}
                      disabled={isUpdating}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label className="text-sm font-medium">Resumo diário do time</Label>
                      <p className="text-xs text-muted-foreground font-display">Push às 23h com o resultado do dia do time</p>
                    </div>
                    <Switch
                      checked={(profile?.notification_settings as any)?.team_daily_summary ?? true}
                      onCheckedChange={() => toggleSetting('team_daily_summary')}
                      disabled={isUpdating}
                    />
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-border/20 space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <Eye className="h-4 w-4 text-primary" />
                    Pré-visualização ao vivo
                  </div>
                  
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold font-display">Exemplo: Lucro (Green)</span>
                      <NotificationPreview 
                        isProfit={true} 
                        settings={{
                          ...((profile?.notification_settings as any) || {
                            show_profit: true,
                            show_daily_total: true,
                            show_streak: true,
                            show_method_name: true,
                            silent_on_loss: true,
                          }),
                          custom_profit_message: customProfitMessage,
                          custom_profit_body: customProfitBody,
                        }} 
                      />
                    </div>
                    <div className="space-y-2">
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold font-display">Exemplo: Prejuízo (Red)</span>
                      <NotificationPreview 
                        isProfit={false} 
                        settings={{
                          ...((profile?.notification_settings as any) || {
                            show_profit: true,
                            show_daily_total: true,
                            show_streak: true,
                            show_method_name: true,
                            silent_on_loss: true,
                          }),
                          custom_loss_message: customLossMessage,
                          custom_loss_body: customLossBody,
                        }} 
                      />
                    </div>
                  </div>
                </div>
              </div>
          </CardContent>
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
