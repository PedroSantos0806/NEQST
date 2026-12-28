import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

/**
 * O Vite só entrega ao navegador variáveis com prefixo VITE_. Como na
 * Vercel elas acabaram nomeadas sem o prefixo, injetamos uma a uma
 * explicitamente, aceitando os dois nomes.
 *
 * É uma lista fechada de propósito: ligar um prefixo genérico como
 * `SUPABASE_` exporia qualquer variável com esse começo — inclusive uma
 * SUPABASE_SERVICE_ROLE_KEY, que ignora o RLS e ficaria legível no
 * bundle que todo mundo baixa.
 */
export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), "");

  const pick = (...names: string[]) =>
    names.map((name) => process.env[name] ?? fileEnv[name]).find(Boolean) ?? "";

  return {
    plugins: [react()],
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(
        pick("VITE_SUPABASE_URL", "SUPABASE_URL"),
      ),
      "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(
        pick("VITE_SUPABASE_ANON_KEY", "SUPABASE_ANON_KEY"),
      ),
      "import.meta.env.VITE_VAPID_PUBLIC_KEY": JSON.stringify(
        pick("VITE_VAPID_PUBLIC_KEY", "VAPID_PUBLIC_KEY"),
      ),
      // Mapa do cadastro de quadras. Em branco usa o OpenStreetMap;
      // trocar por um provedor de satélite é só mexer aqui, sem código.
      "import.meta.env.VITE_MAP_TILE_URL": JSON.stringify(
        pick("VITE_MAP_TILE_URL", "MAP_TILE_URL"),
      ),
      "import.meta.env.VITE_MAP_TILE_ATTRIBUTION": JSON.stringify(
        pick("VITE_MAP_TILE_ATTRIBUTION", "MAP_TILE_ATTRIBUTION"),
      ),
      // Estava no .env.example, era lida em lib/env.ts e consumida em
      // ScanLanding — mas faltava aqui, então `playStoreUrl()` devolvia
      // null sempre e o convite por QR nunca oferecia a Play Store.
      // Funcionalidade morta sem nenhum erro.
      "import.meta.env.VITE_PLAY_STORE_URL": JSON.stringify(
        pick("VITE_PLAY_STORE_URL", "PLAY_STORE_URL"),
      ),
    },
    build: {
      outDir: "dist",
      // Sem sourcemap no bundle publicado: os .map iam para a Vercel
      // com o TypeScript original inteiro, comentários e tudo, legível
      // por qualquer pessoa. Em desenvolvimento continuam ligados.
      sourcemap: mode !== "production",
    },
    // A marca (cores, fonte, logo) mora em ../marca, fora da raiz do Vite.
    server: { port: 5173, fs: { allow: [".."] } },
  };
});
