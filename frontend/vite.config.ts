import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/rpc": {
        target: "http://139.180.140.143",
        changeOrigin: true,
        rewrite: (path) =>
          path.replace(/^\/rpc/, "/rpc/basic/cfb117ebe2aaf75af9734f9fbec46f78/"),
      },
    },
  },
});

// src/global.d.ts
interface Window {
  ethereum?: {
    request: (args: { method: string; params?: object | unknown[] }) => Promise<unknown>;
    on?: (event: string, handler: (...args: unknown[]) => void) => void;
    removeListener?: (event: string, handler: (...args: unknown[]) => void) => void;
  };
}