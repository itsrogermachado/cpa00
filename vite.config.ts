import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    VitePWA({
      // "prompt": a versão nova do app fica esperando até a pessoa clicar em "Atualizar"
      // (aviso em src/components/UpdatePrompt.tsx). Antes era "autoUpdate", que recarregava
      // a página sozinha assim que uma versão nova era publicada.
      registerType: "prompt",
      strategies: "injectManifest",
      srcDir: "public",
      filename: "sw-push.js",
      includeAssets: ["favicon.ico", "apple-touch-icon.png", "robots.txt"],
      injectManifest: {
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        globPatterns: ["**/*.{js,css,html,ico,png,jpg,svg,woff2}"],
      },
      devOptions: {
        enabled: false,
      },
      manifest: {
        // Nome que aparece ao instalar o app no celular e embaixo do ícone.
        name: "00 CPA",
        short_name: "00 CPA",
        description: "Dashboard financeiro 00 CPA",
        lang: "pt-BR",
        // Mesmo fundo escuro do app (antes era o azul do projeto antigo).
        theme_color: "#0a0a0a",
        background_color: "#0a0a0a",
        display: "standalone",
        orientation: "portrait",
        scope: "/",
        start_url: "/",
        icons: [
          {
            src: "/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
          // Ícone "adaptativo" do Android: fundo escuro e logo menor, para não ser cortado
          // quando o celular recorta o ícone em círculo ou quadrado arredondado.
          {
            src: "/pwa-maskable-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-supabase': ['@supabase/supabase-js'],
          'vendor-ui': ['@radix-ui/react-dialog', '@radix-ui/react-popover', '@radix-ui/react-select', '@radix-ui/react-tabs', '@radix-ui/react-tooltip', '@radix-ui/react-dropdown-menu'],
          'vendor-charts': ['recharts'],
          'vendor-query': ['@tanstack/react-query'],
          'vendor-utils': ['date-fns', 'clsx', 'tailwind-merge', 'class-variance-authority'],
        },
      },
    },
  },
}));
