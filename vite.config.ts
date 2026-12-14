import { existsSync } from "node:fs";
import { hash } from "node:crypto";
import dataset from "./src/datasets/champion.json" with { type: "json" };
import { defineConfig } from "vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";

const config = defineConfig(({ command }) => ({
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    {
      name: "champion-assets",
      resolveId(id) {
        if (id === "virtual:champions") return "\0virtual:champions";
      },
      async load(id) {
        if (id !== "\0virtual:champions") return;
        const sharp = command !== "build" ? null : (await import("sharp")).default;
        const champions = await Promise.all(
          Object.values(dataset.data).map(async ({ key, name }) => {
            const png = `/assets/champions/${key}.png`;
            if (!existsSync("public" + png)) return { key, name, icon: "/assets/champions/-1.png" };
            if (!sharp) return { key, name, icon: png };
            const source = await sharp("public" + png)
              .webp({ quality: 90 })
              .toBuffer();
            const fileName = `assets/champions/${key}-${hash("sha256", source).slice(0, 12)}.webp`;
            this.emitFile({ type: "asset", fileName, source });
            return { key, name, icon: "/" + fileName };
          })
        );
        return "export default " + JSON.stringify(champions);
      },
    },
    devtools(),
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
    }),
    react({ compiler: { logDiagnostics: true } }),
  ],
}));

export default config;
