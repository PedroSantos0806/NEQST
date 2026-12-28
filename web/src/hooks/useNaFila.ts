import { useEffect, useState } from "react";
import { partyScreen } from "../lib/api";
import { savedParty } from "../lib/party";

const RELER_MS = 20_000;

/**
 * Quem está com o app aberto está esperando em alguma fila?
 *
 * É o que decide a cor da bolinha no topo. Quem entrou pelo QR não tem
 * conta, então a resposta vem da vaga guardada neste navegador. Vaga que
 * o banco não reconhece mais conta como fora da fila — e não é apagada
 * aqui: quem limpa é a tela da fila, que tem como explicar.
 */
export function useNaFila(): boolean {
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    let alive = true;

    const read = async () => {
      const saved = savedParty();
      const next = saved
        ? await partyScreen(saved.token)
          .then((screen) => !screen.my_party.is_playing)
          .catch(() => false)
        : false;
      if (alive) setWaiting(next);
    };

    void read();
    const id = setInterval(() => void read(), RELER_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  return waiting;
}
