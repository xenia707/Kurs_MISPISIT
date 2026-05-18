/**
 * Vite: React + прокси ``/api`` → backend (Docker задаёт ``VITE_API_PROXY_TARGET=http://backend:8000``).
 * Фронт всегда бьёт в тот же origin, что и страница, поэтому нет CORS; cookie не используем — только Bearer.
 */
import path from "node:path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const proxyTarget =
    env.VITE_API_PROXY_TARGET?.trim() || "http://127.0.0.1:8000";
  return {
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      host: true,
      port: 5173,
      strictPort: true,
      allowedHosts: true,
      proxy: {
        "/api": { target: proxyTarget, changeOrigin: true },
      },
    },
  };
});
