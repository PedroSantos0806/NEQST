import { useState } from "react";
import { isUsableCoordinate } from "../../lib/geocode";
import type { MapPosition } from "./useLeafletMap";

/**
 * A saída para quem já tem o par na mão — e para quando o mapa não
 * carrega. O cadastro não pode depender do mapa para acontecer: na
 * rede de um parque, às vezes não carrega mesmo.
 */
export function CoordinateFields({
  latitude,
  longitude,
  onApply,
}: {
  latitude: number | null;
  longitude: number | null;
  onApply: (position: MapPosition) => void;
}) {
  const [open, setOpen] = useState(false);
  const [lat, setLat] = useState(latitude != null ? latitude.toFixed(6) : "");
  const [lng, setLng] = useState(longitude != null ? longitude.toFixed(6) : "");
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <button
        type="button"
        className="press ad-texto"
        onClick={() => {
          // Reabre já com o que o mapa marcou, não com o que foi
          // digitado da última vez.
          setLat(latitude != null ? latitude.toFixed(6) : "");
          setLng(longitude != null ? longitude.toFixed(6) : "");
          setOpen(true);
        }}
      >
        Digitar as coordenadas
      </button>
    );
  }

  function apply() {
    const parsedLat = Number(lat.replace(",", "."));
    const parsedLng = Number(lng.replace(",", "."));
    if (!isUsableCoordinate(parsedLat, parsedLng)) {
      setError("Latitude entre -90 e 90, longitude entre -180 e 180.");
      return;
    }
    setError(null);
    onApply({ latitude: parsedLat, longitude: parsedLng });
  }

  return (
    <div className="ad-escolha">
      <div className="bt-par">
        <label className="ad-campo">
          Latitude
          <input value={lat} onChange={(e) => setLat(e.target.value)} inputMode="decimal" />
        </label>
        <label className="ad-campo">
          Longitude
          <input value={lng} onChange={(e) => setLng(e.target.value)} inputMode="decimal" />
        </label>
      </div>
      {error && <p role="alert" className="aviso">{error}</p>}
      <button type="button" className="press bt contorno curto" onClick={apply}>
        Levar o alfinete para lá
      </button>
    </div>
  );
}
