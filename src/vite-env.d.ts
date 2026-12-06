/// <reference types="vite/client" />

declare module "virtual:player-images" {
  /** Nomes dos arquivos em public/Img (ex.: "Duda.jpg"). */
  const files: string[];
  export default files;
}

declare module "virtual:player-cutouts" {
  /** Recortes sem fundo em public/recortes, com o mesmo nome da foto (ex.: "Duda.png"). */
  const files: string[];
  export default files;
}

declare module "virtual:hero-backgrounds" {
  /** Fundos em public/fundos-herois, pelo nome interno do herói (ex.: "invoker.jpg"). */
  const files: string[];
  export default files;
}

interface ImportMetaEnv {
  /** "1" liga o modo demonstração (dados inventados, só no navegador). */
  readonly VITE_DEMO?: string;
}
