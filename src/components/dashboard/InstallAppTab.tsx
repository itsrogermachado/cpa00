import { Smartphone, Download, Share, PlusSquare, MoreVertical, Apple, Chrome } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export function InstallAppTab() {
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col gap-2">
        <h2 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
          Instalar Aplicativo
        </h2>
        <p className="text-muted-foreground">
          Transforme o 00 CPA em um aplicativo para acesso rápido e melhor experiência no celular.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="border-primary/20 bg-primary/5 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-primary" />
              Vantagens do App
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-6 w-6 rounded-full bg-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-xs font-bold text-primary">1</span>
              </div>
              <p className="text-sm">Acesso rápido direto da sua tela de início.</p>
            </div>
            <div className="flex items-start gap-3">
              <div className="h-6 w-6 rounded-full bg-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-xs font-bold text-primary">2</span>
              </div>
              <p className="text-sm">Navegação em tela cheia (sem as barras do navegador).</p>
            </div>
            <div className="flex items-start gap-3">
              <div className="h-6 w-6 rounded-full bg-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-xs font-bold text-primary">3</span>
              </div>
              <p className="text-sm">Carregamento mais rápido e estável.</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-primary">
              <Download className="h-5 w-5" />
              Guia de Instalação
            </CardTitle>
            <CardDescription>
              Siga os passos abaixo de acordo com seu dispositivo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue={isIOS ? "ios" : "android"} className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-4">
                <TabsTrigger value="ios" className="flex items-center gap-2">
                  <Apple className="h-4 w-4" /> iPhone
                </TabsTrigger>
                <TabsTrigger value="android" className="flex items-center gap-2">
                  <Chrome className="h-4 w-4" /> Android
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="ios" className="space-y-6 pt-2">
                <div className="space-y-4">
                  <div className="flex items-center gap-4 p-3 rounded-lg bg-muted/50">
                    <div className="bg-background p-2 rounded-md shadow-sm border">
                      <Share className="h-5 w-5 text-primary" />
                    </div>
                    <p className="text-sm">1. Toque no botão de <strong>Compartilhar</strong> no Safari (ícone de seta pra cima).</p>
                  </div>
                  <div className="flex items-center gap-4 p-3 rounded-lg bg-muted/50">
                    <div className="bg-background p-2 rounded-md shadow-sm border">
                      <PlusSquare className="h-5 w-5 text-primary" />
                    </div>
                    <p className="text-sm">2. Role para baixo e selecione <strong>Adicionar à Tela de Início</strong>.</p>
                  </div>
                  <div className="flex items-center gap-4 p-3 rounded-lg bg-muted/50">
                    <div className="bg-primary p-2 rounded-md shadow-sm text-primary-foreground font-bold text-xs">
                      ADD
                    </div>
                    <p className="text-sm">3. Toque em <strong>Adicionar</strong> no canto superior direito.</p>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="android" className="space-y-6 pt-2">
                <div className="space-y-4">
                  <div className="flex items-center gap-4 p-3 rounded-lg bg-muted/50">
                    <div className="bg-background p-2 rounded-md shadow-sm border">
                      <MoreVertical className="h-5 w-5 text-primary" />
                    </div>
                    <p className="text-sm">1. Toque nos <strong>três pontos</strong> no canto superior direito do Chrome.</p>
                  </div>
                  <div className="flex items-center gap-4 p-3 rounded-lg bg-muted/50">
                    <div className="bg-background p-2 rounded-md shadow-sm border">
                      <Download className="h-5 w-5 text-primary" />
                    </div>
                    <p className="text-sm">2. Selecione a opção <strong>Instalar Aplicativo</strong>.</p>
                  </div>
                  <div className="flex items-center gap-4 p-3 rounded-lg bg-muted/50">
                    <div className="bg-primary p-2 rounded-md shadow-sm text-primary-foreground font-bold text-xs px-3">
                      OK
                    </div>
                    <p className="text-sm">3. Confirme em <strong>Instalar</strong> quando o prompt aparecer.</p>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-center pt-4">
        <p className="text-xs text-muted-foreground flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-success animate-pulse" />
          Pronto para instalação via PWA (Progressive Web App)
        </p>
      </div>
    </div>
  );
}