import { Home, Play, Swords, Users, UsersRound, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  match: (route: string) => boolean;
}

export const NAV: NavItem[] = [
  { href: "#/", label: "Início", icon: Home, match: (r) => r === "/" || r === "" },
  { href: "#/jogar", label: "Jogar", icon: Play, match: (r) => r === "/jogar" },
  { href: "#/times", label: "Times", icon: UsersRound, match: (r) => r === "/times" },
  { href: "#/partidas", label: "Partidas", icon: Swords, match: (r) => r.startsWith("/partida") },
  { href: "#/jogadores", label: "Jogadores", icon: Users, match: (r) => r.startsWith("/jogador") },
];
