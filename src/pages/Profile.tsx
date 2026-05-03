import { useState, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Camera, Trash2, User, Loader2, Bell, BellOff, Smartphone } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { subscribeUserToPush, getPushSubscriptionStatus } from '@/lib/pushNotifications';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useProfile } from '@/hooks/useProfile';
import { useAuth } from '@/contexts/AuthContext';

export default function Profile() {
  const navigate = useNavigate();
  const { profile, isLoading, isUpdating, updateProfile, uploadAvatar, removeAvatar } = useProfile();
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const [fullName, setFullName] = useState('');
  const [hasChanges, setHasChanges] = useState(false);
  const [pushStatus, setPushStatus] = useState<'subscribed' | 'prompt' | 'denied' | 'unsupported'>('prompt');
  const [isSubscribing, setIsSubscribing] = useState(false);

  useEffect(() => {
    const checkPush = async () => {
      const status = await getPushSubscriptionStatus();
      setPushStatus(status);
    };
    checkPush();
  }, []);

  useEffect(() => {
    if (profile?.full_name) {
      setFullName(profile.full_name);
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

  const handleSubscribePush = async () => {
    setIsSubscribing(true);
    try {
      await subscribeUserToPush();
      setPushStatus('subscribed');
      toast({
        title: "Notificações ativadas!",
        description: "Você receberá alertas de operações agora.",
      });
    } catch (error: any) {
      toast({
        title: "Erro ao ativar notificações",
        description: error.message || "Tente novamente mais tarde.",
        variant: "destructive",
      });
    } finally {
      setIsSubscribing(false);
    }
  };

  const handleTestNotification = async () => {
    try {
      // Create a temporary notification locally to test permission and visual
      if ("serviceWorker" in navigator) {
        const registration = await navigator.serviceWorker.ready;
        registration.showNotification("Teste de Notificação - 00 CPA", {
          body: "Se você está vendo isso, as notificações visuais estão funcionando corretamente! 🚀",
          icon: "/pwa-192x192.png",
          badge: "/favicon.ico",
          tag: "test-notification",
          data: { url: "/dashboard" }
        });
        
        toast({
          title: "Teste enviado!",
          description: "Verifique a central de notificações do seu aparelho.",
        });
      }
    } catch (error) {
      toast({
        title: "Erro no teste",
        description: "Não foi possível disparar o alerta visual.",
        variant: "destructive",
      });
    }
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

        {/* Notifications Card */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-primary" />
              Notificações Push
            </CardTitle>
            <CardDescription>
              Receba alertas em tempo real das operações do seu time diretamente no seu celular
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 rounded-xl bg-muted/30 border border-border/50">
              <div className="flex items-center gap-3">
                <div className={cn(
                  "p-2 rounded-lg",
                  pushStatus === 'subscribed' ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"
                )}>
                  {pushStatus === 'subscribed' ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
                </div>
                <div>
                  <p className="font-medium text-sm">Status das Notificações</p>
                  <p className="text-xs text-muted-foreground">
                    {pushStatus === 'subscribed' ? 'Ativadas neste dispositivo' : 
                     pushStatus === 'denied' ? 'Bloqueadas no navegador' :
                     pushStatus === 'unsupported' ? 'Não suportado neste navegador' :
                     'Aguardando ativação'}
                  </p>
                </div>
              </div>
              
              {pushStatus !== 'subscribed' && pushStatus !== 'unsupported' && (
                <Button 
                  size="sm" 
                  onClick={handleSubscribePush}
                  disabled={isSubscribing}
                  className="gap-2"
                >
                  {isSubscribing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Smartphone className="h-4 w-4" />
                  )}
                  Ativar no Celular
                </Button>
              )}

              {pushStatus === 'subscribed' && (
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={handleTestNotification}
                  className="gap-2 border-success/30 hover:bg-success/10 text-success"
                >
                  <Bell className="h-4 w-4" />
                  Testar Alerta
                </Button>
              )}
            </div>

            {pushStatus === 'unsupported' && (
              <p className="text-xs text-destructive bg-destructive/5 p-3 rounded-lg">
                Seu navegador não suporta notificações Push. Se estiver no iPhone, lembre-se de adicionar o app à <strong>Tela de Início</strong> primeiro.
              </p>
            )}
            
            {pushStatus === 'denied' && (
              <p className="text-xs text-warning bg-warning/5 p-3 rounded-lg border border-warning/20">
                As notificações foram bloqueadas. Você precisa resetar as permissões de site nas configurações do seu navegador para ativar.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
