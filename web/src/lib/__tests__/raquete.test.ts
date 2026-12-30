import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ANTIVIBRADORES, COR_DO_PISO, MODELOS, NEUTRA, PADRAO, PINTURAS, PISOS, completa, some,
} from "../raquete";

const sql = readFileSync("../supabase/migrations/20261228120000_raquete_do_jogador.sql", "utf8");

/** As opções aceitas pelo banco para uma peça. */
function noBanco(peca: string): string[] {
  const lista = new RegExp(`'${peca}'\\s+in \\(([^)]*)\\)`).exec(sql)?.[1] ?? "";
  return [...lista.matchAll(/'(\w+)'/g)].map((m) => m[1]);
}

describe("raquete", () => {
  it("oferece as mesmas opções que o banco aceita", () => {
    expect(noBanco("model")).toEqual(MODELOS.map((o) => o.valor));
    expect(noBanco("court")).toEqual(PISOS.map((o) => o.valor));
    expect(noBanco("paint")).toEqual(PINTURAS.map((o) => o.valor));
    expect(noBanco("damper")).toEqual(ANTIVIBRADORES.map((o) => o.valor));
  });

  it("começa igual ao padrão do banco", () => {
    const padrao = /jsonb not null default\s+'(\{.*?\})'/.exec(sql)?.[1];
    expect(JSON.parse(padrao!)).toEqual(PADRAO);
  });

  it("completa a raquete antiga, que só tinha duas cores", () => {
    expect(completa({ frame: "#C49051", grip: "#F1ECEF" })).toEqual({
      ...PADRAO, frame: "#C49051", grip: "#F1ECEF",
    });
  });

  it("dá a neutra a quem entrou sem conta", () => {
    expect(completa(null)).toBe(NEUTRA);
  });

  it("percebe a cor que some no piso", () => {
    for (const cor of Object.values(COR_DO_PISO)) expect(some(cor, cor)).toBe(true);
    expect(some("#F6F1E6", COR_DO_PISO.clay)).toBe(false);
    expect(some("#0F271D", COR_DO_PISO.grass)).toBe(false);
  });
});
