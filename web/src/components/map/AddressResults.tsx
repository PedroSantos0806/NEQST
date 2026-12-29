import { Close } from "../icons";
import type { GeocodeHit } from "../../lib/geocode";

/**
 * Quando a busca devolve mais de um lugar, quem escolhe é o operador —
 * "Rua das Flores" existe em toda cidade do Brasil.
 */
export function AddressResults({
  hits,
  onPick,
  onClose,
}: {
  hits: GeocodeHit[];
  onPick: (hit: GeocodeHit) => void;
  onClose: () => void;
}) {
  return (
    <div className="ad-escolha">
      <div className="ct-linha">
        <span>Qual destes?</span>
        <button
          type="button"
          className="press fl-tira"
          onClick={onClose}
          aria-label="Fechar a lista de endereços"
        >
          <Close size={20} />
        </button>
      </div>
      {hits.map((hit) => (
        <button
          key={`${hit.latitude},${hit.longitude}`}
          type="button"
          className="press"
          onClick={() => onPick(hit)}
        >
          {hit.label}
        </button>
      ))}
    </div>
  );
}
