import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      // « server-only » lève une erreur hors de Next.js : les tests le remplacent par un module vide
      "server-only": fileURLToPath(new URL("./tests/module-vide.ts", import.meta.url)),
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
  },
});
