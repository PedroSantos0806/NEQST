import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { parkScreen } from "../lib/api";
import { mmss, PISO_COLOR } from "../lib/format";
import { rememberCourt, rememberPark } from "../lib/nav";
import { ErrorState, Loading } from "../components/ui";
import { BottomNav } from "../components/BottomNav";
import { Marca, Numeros, Piso, Topo } from "../components/Topo";
import { ChevronRight } from "../components/icons";
import { useMe } from "../hooks/useMe";
import { useTicker } from "../hooks/useLiveCourt";
import type { CourtScreen, ParkScreen } from "../lib/types";

export function Park() {
  const { parkId } = useParams<{ parkId: string }>();
  const navigate = useNavigate();
  const profile = useMe();
  const [data, setData] = useState<ParkScreen | null>(null);
  const [error, setError] = useState<Error | null>(null);

  // Os cronômetros dos cartões correm aqui; os dados chegam de 20 em
  // 20 segundos. Dentro da quadra é que o Realtime entra.
  useTicker(true);

  async function load() {
    if (!parkId) return;
    setError(null);
    try {
      setData(await parkScreen(parkId));
    } catch (cause) {
      setError(cause as Error);
    }
  }

  useEffect(() => {
    void load();
    const id = setInterval(() => void load(), 20000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parkId]);

  useEffect(() => {
    if (!data) return;
    rememberPark(data.park.id);
    const first = data.courts[0];
    if (first) rememberCourt(data.park.id, first.court.id);
  }, [data]);

  if (error) {
    return (
      <Marca>
        <ErrorState title="Não conseguimos carregar o parque" detail={error.message} onRetry={load} />
      </Marca>
    );
  }
  if (!data) return <Marca><Loading what="Carregando quadras" /></Marca>;

  const name = profile?.profile?.full_name ?? profile?.profile?.username;
  const joined = data.my_state.state !== "free" ? data.my_state : null;
  const position = joined?.court_id ? positionOf(data, joined.court_id) : null;

  return (
    <Marca>
      <div className="screen pg">
        <Topo
          esperando={data.my_state.state === "queued"}
          volta={{ para: "/", texto: "Parques" }}
          nome={name}
        />

        <div className="pg-abre">
          <h1>{data.park.name}</h1>
          <p>Escolha a quadra para ver o placar e a fila.</p>
        </div>

        <Numeros
          painel
          quadras={data.summary.courts}
          emJogo={data.summary.live}
          naFila={data.summary.queued}
        />

        {joined?.court_id && (
          <button
            type="button"
            className="press bt grande"
            style={{ justifyContent: "space-between", textAlign: "left" }}
            onClick={() => navigate(`/quadra/${joined.court_id}`)}
          >
            <span>
              {joined.state === "playing"
                ? "Você está em quadra"
                : position
                  ? `Você é o ${position} da fila`
                  : "Você está na fila"}
              <span style={{ display: "block", fontSize: 15 }}>{joined.where}</span>
            </span>
            <ChevronRight size={24} />
          </button>
        )}

        <h2>Quadras</h2>

        <div className="pg-lista">
          {data.courts.map((court) => (
            <CourtCard
              key={court.court.id}
              court={court}
              onOpen={() => navigate(`/quadra/${court.court.id}`)}
            />
          ))}
          {data.courts.length === 0 && (
            <p className="pg-vazio">Este parque ainda não tem quadras cadastradas.</p>
          )}
        </div>
      </div>

      <BottomNav parkId={data.park.id} tab="home" courtId={data.courts[0]?.court.id} />
    </Marca>
  );
}

/** A posição do jogador na fila, se ele estiver numa das quadras daqui. */
function positionOf(data: ParkScreen, courtId: string): string | null {
  const court = data.courts.find((item) => item.court.id === courtId);
  return court?.my_entry?.position_label ?? null;
}

/** Segundos até um horário do servidor, sem passar do zero. */
const until = (iso: string) =>
  Math.max(0, Math.floor((new Date(iso).getTime() - Date.now()) / 1000));

/**
 * Uma quadra da lista: o piso, quanto falta e quanta gente espera.
 *
 * O número é o mesmo do totem e do placar — o que FALTA, contando para
 * baixo. É o que responde "vale a pena ir para lá agora?".
 */
export function CourtCard({ court, onOpen }: { court: CourtScreen; onOpen: () => void }) {
  const match = court.match?.is_live ? court.match : null;
  const paused = Boolean(court.is_paused && court.pause);
  const trading = !paused && court.is_handover ? court.handover : null;

  const clock = paused && court.pause
    ? { label: `Pausada · ${court.pause.label}`, value: (Date.now() - new Date(court.pause.since).getTime()) / 1000 }
    : match
      ? { label: "faltam", value: until(match.expires_at) }
      : trading
        ? { label: "Trocando de jogo", value: until(trading.until) }
        : null;

  return (
    <button type="button" className="press qd" onClick={onOpen}>
      <span className="qd-nome">{court.court.name}</span>
      {clock
        ? <span className="qd-tempo">{mmss(clock.value)}</span>
        : (
          <span className={court.court_accepting ? "qd-livre" : "qd-livre fora"}>
            {court.court_accepting ? "Quadra livre" : "Indisponível"}
          </span>
        )}

      <Piso cor={PISO_COLOR[court.court.surface]}>{court.court.surface_label}</Piso>
      <span className="qd-estado">{clock?.label}</span>

      {(clock || court.court_accepting) && (
        <span style={{ gridColumn: "1 / -1" }}>{court.players_line}</span>
      )}

      <span className="qd-pe">
        <span>{court.queue_text}</span>
        <span className="piso">
          Ver placar e fila
          <ChevronRight size={18} />
        </span>
      </span>
    </button>
  );
}
