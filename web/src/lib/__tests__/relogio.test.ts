import { describe, expect, it } from "vitest";
import { advance, anchor, isOver } from "../relogio";
import type { TotemState } from "../types";

function state(over: Partial<TotemState> = {}): TotemState {
  return {
    state: "playing",
    remaining_seconds: 684,
    elapsed_seconds: 1716,
    changeover_left: 0,
    playing: { entry_id: "p1", name: "Rafael", size: 2, label: "Simples", members: [] },
    next: null,
    pause: null,
    queue: [{ entry_id: "e1", eta_seconds: 774 }],
    ...over,
  } as unknown as TotemState;
}

describe("o relógio entre duas leituras", () => {
  it("em jogo, o que falta desce e o tempo em quadra sobe", () => {
    const later = advance(state(), 3);
    expect(later.remaining_seconds).toBe(681);
    expect(later.elapsed_seconds).toBe(1719);
    expect(later.queue[0].eta_seconds).toBe(771);
  });

  it("na troca, conta para baixo e para no zero", () => {
    const later = advance(state({ state: "changeover", changeover_left: 2 }), 5);
    expect(later.changeover_left).toBe(0);
    expect(isOver(later)).toBe(true);
    // O tempo de jogo de ninguém está correndo na troca.
    expect(later.remaining_seconds).toBe(684);
  });

  it("na pausa, conta para cima e a previsão da fila não anda", () => {
    const pause = { kind: "rega", label: "Rega", since: "2026-12-28T13:00:00Z", seconds: 59 } as const;
    const later = advance(state({ state: "paused", pause }), 2);
    expect(later.pause?.seconds).toBe(61);
    expect(later.queue[0].eta_seconds).toBe(774);
    expect(isOver(later)).toBe(false);
  });

  it("leituras com até um segundo de diferença não fazem o número pular", () => {
    let reading: { data: TotemState; at: number } | null = null;
    const shown: number[] = [];
    // Leitura a cada 5 s, com a rede atrasando de 0 a 900 ms.
    const delay = [0, 900, 100, 700, 300, 0];
    for (let ms = 0; ms < 30_000; ms += 100) {
      const i = Math.floor(ms / 5000);
      if (ms % 5000 === delay[i]) {
        const data = state({ remaining_seconds: 600 - i * 5 });
        reading = { data, at: anchor(reading, data, ms) };
      }
      const value = advance(reading!.data, Math.floor((ms - reading!.at) / 1000)).remaining_seconds;
      if (shown.at(-1) !== value) shown.push(value);
    }
    expect(shown).toEqual(Array.from({ length: 30 }, (_, i) => 600 - i));
  });

  it("ajuste do administrador vale na hora", () => {
    const at = anchor({ data: state(), at: 0 }, state({ remaining_seconds: 984 }), 5000);
    expect(at).toBe(5000);
  });

  it("jogo novo não herda o relógio do anterior", () => {
    const playing = { entry_id: "p2", name: "Bia", size: 2, label: "Simples", members: [] };
    const next = state({ remaining_seconds: 684, playing });
    expect(anchor({ data: state(), at: 0 }, next, 800)).toBe(800);
  });
});
