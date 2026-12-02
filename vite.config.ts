import fs from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const IMG_DIR = path.resolve(__dirname, "public/Img");
const IMG_EXT = /\.(png|jpe?g|webp|gif|avif)$/i;
const VIRTUAL_ID = "virtual:player-images";
const RESOLVED_ID = "\0" + VIRTUAL_ID;

/**
 * Lista as imagens de public/Img como um módulo virtual.
 * Para adicionar uma imagem nova: coloque o arquivo em public/Img e suba no git.
 */
function playerImages(): Plugin {
  const list = () =>
    fs.existsSync(IMG_DIR)
      ? fs.readdirSync(IMG_DIR).filter((f) => IMG_EXT.test(f)).sort()
      : [];

  return {
    name: "x5-player-images",
    resolveId: (id) => (id === VIRTUAL_ID ? RESOLVED_ID : undefined),
    load: (id) => (id === RESOLVED_ID ? `export default ${JSON.stringify(list())};` : undefined),
    configureServer(server) {
      server.watcher.add(IMG_DIR);
      const refresh = (file: string) => {
        if (!file.startsWith(IMG_DIR)) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.on("add", refresh);
      server.watcher.on("unlink", refresh);
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), playerImages()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
