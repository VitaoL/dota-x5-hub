/** 12345 → "12,3k"; abaixo de mil, o número puro. */
export const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(".", ",")}k` : String(n));

export const shortDate = (playedAt: string) => new Date(playedAt + "T12:00:00").toLocaleDateString("pt-BR");

export const longDate = (playedAt: string) =>
  new Date(playedAt + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" });
