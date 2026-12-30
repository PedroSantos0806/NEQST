/**
 * As peças da raquete do jogador.
 *
 * As opções são as mesmas de racket_is_valid(), no banco. As cores vêm
 * da tabela racket_palette: valem só para a raquete, nunca para a tela.
 */
import type { Racket } from "./types";

type Opcao<T> = { valor: T; nome: string };

export const MODELOS: Opcao<Racket["model"]>[] = [
  { valor: "classica", nome: "Clássica" },
  { valor: "potencia", nome: "Potência" },
  { valor: "madeira", nome: "Madeira" },
];

export const PISOS: Opcao<Racket["court"]>[] = [
  { valor: "clay", nome: "Saibro" },
  { valor: "grass", nome: "Grama" },
  { valor: "hard", nome: "Rápida" },
];

export const PINTURAS: Opcao<Racket["paint"]>[] = [
  { valor: "lisa", nome: "Lisa" },
  { valor: "ombros", nome: "Ombros" },
  { valor: "topo", nome: "Topo" },
  { valor: "laterais", nome: "Laterais" },
  { valor: "faixas", nome: "Faixas" },
  { valor: "metade", nome: "Metade" },
  { valor: "base", nome: "Base" },
  { valor: "filete", nome: "Filete" },
];

export const ANTIVIBRADORES: Opcao<Racket["damper"]>[] = [
  { valor: "bolinha", nome: "Bolinha" },
  { valor: "anel", nome: "Anel" },
  { valor: "quadrado", nome: "Quadrado" },
  { valor: "longo", nome: "Longo" },
  { valor: "sem", nome: "Sem" },
];

export const PADRAO: Racket = {
  model: "classica",
  court: "clay",
  paint: "ombros",
  frame: "#F6F1E6",
  accent: "#0F271D",
  strings: "#F6F1E6",
  grip: "#0F271D",
  damper: "bolinha",
  damper_color: "#95D800",
};

/** Quem entrou sem conta: a raquete neutra, sobre o verde escuro. */
export const NEUTRA: Racket = {
  ...PADRAO,
  paint: "lisa",
  accent: "#F6F1E6",
  grip: "#F6F1E6",
  damper: "sem",
};

/** Completa o que faltar: o banco antigo só manda `frame` e `grip`. */
export const completa = (racket: Partial<Racket> | null | undefined): Racket =>
  racket?.frame ? { ...PADRAO, ...racket } : NEUTRA;

/* Os HEX dos pisos, para a conta de contraste. Os mesmos de marca/tokens.css. */
export const COR_DO_PISO: Record<Racket["court"], string> = {
  clay: "#CE5D35",
  grass: "#2C7A50",
  hard: "#39678C",
};

export function luminancia(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Cor que some no fundo ganha contorno, em vez de ser proibida. */
export function some(cor: string, fundo: string): boolean {
  const [a, b] = [luminancia(cor), luminancia(fundo)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 1.45;
}
