import fs from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const IMG_EXT = /\.(png|jpe?g|webp|gif|avif)$/i;

/**
 * Lista as imagens de uma pasta de public/ como um módulo virtual.
 * Para adicionar uma imagem nova: coloque o arquivo na pasta e suba no git.
 */
function folderImages(virtualId: string, folder: string): Plugin {
  const dir = path.resolve(__dirname, "public", folder);
  const resolved = "\0" + virtualId;
  const list = () =>
    fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => IMG_EXT.test(f)).sort() : [];

  return {
    name: `x5-images:${folder}`,
    resolveId: (id) => (id === virtualId ? resolved : undefined),
    load: (id) => (id === resolved ? `export default ${JSON.stringify(list())};` : undefined),
    configureServer(server) {
      server.watcher.add(dir);
      const refresh = (file: string) => {
        if (!file.startsWith(dir)) return;
        const mod = server.moduleGraph.getModuleById(resolved);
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
  plugins: [
    react(),
    tailwindcss(),
    folderImages("virtual:player-images", "Img"),
    folderImages("virtual:player-cutouts", "recortes"),
    folderImages("virtual:hero-backgrounds", "fundos-herois"),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
