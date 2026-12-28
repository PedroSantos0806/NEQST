import { useEffect, useRef, useState } from "react";
import { advance, anchor, isOver } from "../lib/relogio";
import type { TotemState } from "../lib/types";

/**
 * O estado da quadra com os segundos correndo.
 *
 * `onZero` é chamado uma vez quando a contagem zera: o próximo estado
 * (a troca, o jogo seguinte) já existe no banco, e esperar a leitura
 * marcada deixaria a tela parada em 00:00.
 */
export function useRelogio<T extends TotemState>(data: T | null, onZero?: () => void): T | null {
  const reading = useRef<{ data: T; at: number } | null>(null);
  const [, redraw] = useState(0);

  // Na renderização e não num efeito: a leitura nova já sai desenhada
  // no segundo certo, sem piscar o número cru por um quadro.
  if (data === null) reading.current = null;
  else if (reading.current?.data !== data) {
    reading.current = { data, at: anchor(reading.current, data, Date.now()) };
  }

  const at = reading.current?.at ?? 0;
  const running = data !== null && data.state !== "free";

  // Acorda na virada de cada segundo. Um setInterval de 1 s atrasa um
  // pouco a cada volta, e de tempos em tempos pularia um número.
  useEffect(() => {
    if (!running) return;
    let id = 0;
    const next = () => {
      const wait = 1000 - (((Date.now() - at) % 1000) + 1000) % 1000;
      id = window.setTimeout(() => {
        redraw((n) => n + 1);
        next();
      }, wait + 5);
    };
    next();
    return () => window.clearTimeout(id);
  }, [running, at]);

  const now = data && advance(data, Math.floor((Date.now() - at) / 1000));
  const over = now !== null && isOver(now);

  const zero = useRef(onZero);
  zero.current = onZero;
  useEffect(() => {
    if (!over) return;
    const id = window.setTimeout(() => zero.current?.(), 400);
    return () => window.clearTimeout(id);
  }, [over]);

  return now;
}
