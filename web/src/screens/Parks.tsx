import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { parksOverview } from "../lib/api";
import { getPosition } from "../lib/geo";
import { ErrorState, Loading } from "../components/ui";
import { Marca, Numeros, Piso, Topo } from "../components/Topo";
import { ChevronRight, Lock, Pin } from "../components/icons";
import { distance, firstName, greeting, PISO_COLOR } from "../lib/format";
import { useMe } from "../hooks/useMe";
import type { ParkCard } from "../lib/types";

export function Parks() {
  const navigate = useNavigate();
  const profile = useMe();
  const [parks, setParks] = useState<ParkCard[] | null>(null);
  const [error, setError] = useState<Error | null>(null);

  async function load() {
    setError(null);
    try {
      // A localização é um plus para ordenar por distância: sem ela o
      // app abre do mesmo jeito, com todos os parques.
      const coords = await getPosition(6000).catch(() => null);
      setParks(await parksOverview(coords));
    } catch (cause) {
      setError(cause as Error);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const name = profile?.profile?.full_name ?? profile?.profile?.username;

  if (error) {
    return (
      <Marca>
        <ErrorState title="Não conseguimos carregar os parques" detail={error.message} onRetry={load} />
      </Marca>
    );
  }
  if (!parks) return <Marca><Loading what="Procurando parques perto de você" /></Marca>;

  return (
    <Marca>
      <div className="screen pg">
        <Topo esperando={parks.some((park) => park.is_mine)} nome={name} />

        <div className="pg-abre">
          <span>{name ? `${greeting()}, ${firstName(name)}` : greeting()}</span>
          <h1>Onde você vai jogar hoje?</h1>
          <p>
            Escolha o parque para ver as quadras, o placar e a fila ao vivo.
            {!name && " Para entrar na fila, use o totem da quadra ou escaneie o QR dela."}
          </p>
        </div>

        {/*
          O admin entra por aqui. Antes o único caminho era Perfil ›
          Administração, dois toques escondidos atrás de uma tela que não
          tem nada a ver com gerenciar quadras.
        */}
        {profile?.profile?.role === "admin" && (
          <button type="button" className="press bt contorno" onClick={() => navigate("/admin")}>
            <Lock size={20} />
            Administrar quadras, parques e contas
          </button>
        )}

        <div className="pg-secao">
          <h2>Parques</h2>
          <span>{parks.length} com NEQST</span>
        </div>

        {parks.length === 0 && <p className="pg-vazio">Nenhum parque cadastrado ainda.</p>}

        <div className="pg-lista">
          {parks.map((park) => <ParkRow key={park.park_id} park={park} />)}
        </div>
      </div>
    </Marca>
  );
}

export function ParkRow({ park }: { park: ParkCard }) {
  const far = distance(park.distance_meters);

  return (
    <Link to={`/parque/${park.park_id}`} className="press pq">
      <span className="pq-foto">
        {park.photo_url
          ? <img src={park.photo_url} alt={`${park.name} — ${park.photo_alt ?? "quadra"}`} />
          : <Quadra />}
        <span className="pq-vivo">
          {park.any_live && <span className="dot" style={{ background: "var(--neqst-limao)" }} />}
          {park.live_text}
        </span>
      </span>

      <span className="pq-corpo">
        <span className="ct-linha">
          <span>
            <span className="pq-nome">{park.name}</span>
            <span className="piso" style={{ display: "flex" }}>
              <Pin size={16} />
              {park.district ?? "—"}{far ? ` · ${far}` : ""}
            </span>
          </span>
          <ChevronRight size={24} />
        </span>

        <Numeros quadras={park.courts_count} emJogo={park.live_count} naFila={park.queue_count} />

        {park.surfaces.length > 0 && (
          <span className="pq-pisos">
            {park.surfaces.map((surface) => (
              <Piso key={surface.surface} cor={PISO_COLOR[surface.surface]}>{surface.label}</Piso>
            ))}
          </span>
        )}
        {park.is_mine && <span className="aviso">Você está na fila aqui</span>}
      </span>
    </Link>
  );
}

/** As linhas de uma quadra vista de cima, para o parque ainda sem foto. */
function Quadra() {
  return (
    <svg
      viewBox="0 0 350 160"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      stroke="var(--neqst-areia)"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M45 18h260v124H45zM45 34h260M45 126h260M175 8v144M106 34v92M244 34v92M106 80h138" />
    </svg>
  );
}
