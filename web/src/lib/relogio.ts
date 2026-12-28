import type { TotemState } from "./types";

/**
 * O relógio da quadra entre duas leituras do banco.
 *
 * O banco manda "faltam 684 s" junto com o resto do estado, e a tela só
 * pergunta de novo dali a 5 ou 10 segundos. Desenhar o número recebido
 * fazia o cronômetro andar aos saltos; aqui ele anda sozinho, e cada
 * leitura nova só confere.
 */

/** O estado como ele está `seconds` segundos inteiros depois da leitura. */
export function advance<T extends TotemState>(data: T, seconds: number): T {
  if (seconds === 0) return data;
  const down = (value: number) => Math.max(0, value - seconds);
  const live = data.state === "playing" || data.state === "ending";
  const paused = data.state === "paused";

  return {
    ...data,
    remaining_seconds: live ? down(data.remaining_seconds) : data.remaining_seconds,
    elapsed_seconds: live ? Math.max(0, data.elapsed_seconds + seconds) : data.elapsed_seconds,
    changeover_left: data.state === "changeover" ? down(data.changeover_left) : data.changeover_left,
    pause: paused && data.pause
      ? { ...data.pause, seconds: Math.max(0, data.pause.seconds + seconds) }
      : data.pause,
    // Pausada, a fila não anda: a previsão não pode correr.
    queue: paused
      ? data.queue
      : data.queue.map((row) =>
        row.eta_seconds === null ? row : { ...row, eta_seconds: down(row.eta_seconds) }
      ),
  };
}

/** O número grande de cada estado, com o sentido em que ele corre. */
function clockOf(data: TotemState): { key: string; value: number; sign: 1 | -1 } | null {
  switch (data.state) {
    case "playing":
    case "ending":
      return { key: `jogo:${data.playing?.entry_id}`, value: data.remaining_seconds, sign: -1 };
    case "changeover":
      return { key: `troca:${data.next?.entry_id}`, value: data.changeover_left, sign: -1 };
    case "paused":
      return { key: `pausa:${data.pause?.since}`, value: data.pause?.seconds ?? 0, sign: 1 };
    default:
      return null;
  }
}

/** Quanto a leitura nova pode discordar da tela sem o relógio pular. */
const SLACK_MS = 1500;

/**
 * De que instante contar a leitura que acabou de chegar.
 *
 * O banco manda segundos inteiros e a rede atrasa, então duas leituras
 * certas discordam em até um segundo — e contar cada uma do zero faria
 * o cronômetro repetir ou engolir um número. Diferença pequena mantém o
 * relógio que já estava correndo; diferença grande é mudança de verdade
 * (o admin ajustou o tempo) e vale na hora.
 */
export function anchor(
  previous: { data: TotemState; at: number } | null,
  fresh: TotemState,
  now: number,
): number {
  const before = previous && clockOf(previous.data);
  const after = clockOf(fresh);
  if (!previous || !before || !after || before.key !== after.key) return now;

  const shown = before.value * 1000 + before.sign * (now - previous.at);
  const at = now - after.sign * (shown - after.value * 1000);
  return Math.abs(now - at) <= SLACK_MS ? at : now;
}

/** O contador regressivo deste estado chegou ao fim? */
export function isOver(data: TotemState): boolean {
  const clock = clockOf(data);
  return clock !== null && clock.sign === -1 && clock.value === 0;
}
