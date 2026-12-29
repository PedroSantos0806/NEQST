import { useState } from "react";
import { adminUpsertCourt, adminUpsertPark } from "../lib/api";
import { Check } from "../components/icons";
import { MapPicker, type MapPosition } from "../components/MapPicker";
import { Piso } from "../components/Topo";
import { PISO_COLOR } from "../lib/format";
import { LIMITS, rangeHint, readNumber } from "../lib/limits";
import type { AdminCourt, AdminPark } from "../lib/types";

/**
 * Os dois formulários da administração — parque e quadra — com os
 * controles que só eles usam.
 *
 * Moravam dentro de `Admin.tsx`, que passou de 900 linhas e doze
 * componentes num arquivo só. Aqui está o que se edita quando um campo
 * do cadastro muda; lá ficou a navegação, a listagem e o QR.
 */

const SURFACES: { value: AdminCourt["surface"]; label: string }[] = [
  { value: "clay", label: "Saibro" },
  { value: "hard", label: "Rápida" },
  { value: "grass", label: "Grama" },
];

/** Escolher um entre poucos: as seções da administração, o piso, o período. */
export function Abas<T extends string | number>({ rotulo, atual, opcoes, onPick }: {
  rotulo: string;
  atual: T;
  opcoes: (readonly [T, React.ReactNode])[];
  onPick: (valor: T) => void;
}) {
  return (
    <div className="ad-abas" role="group" aria-label={rotulo}>
      {opcoes.map(([valor, texto]) => (
        <button
          key={valor}
          type="button"
          className="press"
          aria-pressed={atual === valor}
          onClick={() => onPick(valor)}
        >
          {texto}
        </button>
      ))}
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="ad-campo">
      {label}
      {children}
      {hint && <span className="nota">{hint}</span>}
    </label>
  );
}

/**
 * Mesmo rótulo do `Field`, mas sem o `<label>` em volta: serve para
 * blocos que já têm botões e campos próprios dentro — um `<label>`
 * envolvendo controles rouba o clique do primeiro deles.
 */
function Group({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="ad-campo">
      <span>{label}</span>
      {children}
      {hint && <span className="nota">{hint}</span>}
    </div>
  );
}

export function ParkForm({
  park,
  onCancel,
  onSaved,
}: {
  park?: AdminPark;
  onCancel: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(park?.name ?? "");
  const [district, setDistrict] = useState(park?.district ?? "");
  const [city, setCity] = useState(park?.city ?? "");
  const [address, setAddress] = useState(park?.address ?? "");
  const [position, setPosition] = useState<MapPosition | null>(
    park ? { latitude: park.latitude, longitude: park.longitude } : null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    // O nome é conferido aqui pelo mesmo motivo que a posição: ir ao
    // servidor para descobrir que um campo está vazio é uma viagem
    // desnecessária, e a tela já sabe a resposta.
    if (name.trim() === "") {
      setError("Informe o nome do parque.");
      return;
    }
    if (!position) {
      setError("Marque no mapa onde fica o parque — arraste o alfinete ou use a sua localização.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await adminUpsertPark({
        id: park?.id,
        name,
        district,
        city,
        address: address.trim(),
        latitude: position.latitude,
        longitude: position.longitude,
      });
      await onSaved();
    } catch (cause) {
      setError((cause as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="fade ad-form">
      <span className="ct-titulo">
        {park ? "Editar parque" : "Novo parque"}
      </span>

      <Field label="Nome">
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Bairro / região" hint="Aparece sob o nome na lista.">
        <input value={district} onChange={(e) => setDistrict(e.target.value)} />
      </Field>
      <Field label="Cidade">
        <input value={city} onChange={(e) => setCity(e.target.value)} />
      </Field>

      <Field label="Endereço" hint="Rua e número da entrada do parque. É a referência de quem vai chegar.">
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Av. Exemplo, 1000 — Bairro"
          autoComplete="off"
          maxLength={200}
         
        />
      </Field>

      <Group label="Posição no mapa">
        <MapPicker
          latitude={position?.latitude ?? null}
          longitude={position?.longitude ?? null}
          onChange={setPosition}
          subject="parque"
          query={[address, district, city].filter(Boolean).join(", ")}
        />
      </Group>

      {error && <p role="alert" className="aviso">{error}</p>}

      <div className="bt-par">
        <button type="button" className="press bt contorno" onClick={onCancel}>
          Cancelar
        </button>
        <button type="button" className="press bt" disabled={busy} onClick={() => void save()}>
          {busy ? "Salvando…" : "Salvar"}
        </button>
      </div>
    </div>
  );
}

export function CourtForm({
  court,
  park,
  nextNumber,
  onCancel,
  onSaved,
}: {
  court?: AdminCourt;
  park: AdminPark;
  nextNumber?: number;
  onCancel: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(court?.name ?? "");
  const [surface, setSurface] = useState(court?.surface ?? "clay");
  const [slot, setSlot] = useState(String(court?.slot_minutes ?? 40));
  const [tolerance, setTolerance] = useState(String((court?.call_window_seconds ?? 120) / 60));
  const [nfc, setNfc] = useState(court?.has_nfc_tag ?? false);
  const [active, setActive] = useState(court?.is_active ?? true);
  const [radius, setRadius] = useState(String(court?.max_distance_meters ?? 1000));
  const [checkDistance, setCheckDistance] = useState(court?.enforce_proximity ?? true);
  const [mode, setMode] = useState<"fixed_qr" | "host">(court?.queue_mode ?? "fixed_qr");
  const [address, setAddress] = useState(court?.address ?? park.address ?? "");
  const [position, setPosition] = useState<MapPosition | null>(
    court ? { latitude: court.latitude, longitude: court.longitude } : null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!position) {
      setError("Marque no mapa onde fica a quadra — arraste o alfinete, use a sua localização "
        + "ou toque em “Usar a posição do parque”.");
      return;
    }

    /*
     * Os números são conferidos aqui, contra as mesmas faixas que o
     * banco impõe. Antes isto era `Number(campo) || padrão`: "abc"
     * virava 40 e "0" virava 1000, sem dizer nada a ninguém; e um 10
     * no slot ia até o banco só para voltar como erro em inglês.
     */
    const parsedSlot = readNumber(slot, LIMITS.slotMinutes);
    if (!parsedSlot.ok) { setError(parsedSlot.message); return; }

    const parsedTolerance = readNumber(tolerance, LIMITS.callWindowMinutes);
    if (!parsedTolerance.ok) { setError(parsedTolerance.message); return; }

    // No modo anfitrião a distância é sempre exigida, então o raio
    // precisa ser válido mesmo com o interruptor desligado.
    let parsedRadius = { ok: true, value: 1000 } as const as { ok: true; value: number };
    if (checkDistance || mode === "host") {
      const read = readNumber(radius, LIMITS.maxDistanceMeters);
      if (!read.ok) { setError(read.message); return; }
      parsedRadius = read;
    }

    setBusy(true);
    setError(null);
    try {
      await adminUpsertCourt({
        id: court?.id,
        parkId: court ? undefined : park.id,
        name: name || undefined,
        surface,
        address: address.trim(),
        latitude: position.latitude,
        longitude: position.longitude,
        slotMinutes: parsedSlot.value,
        callWindowSeconds: Math.round(parsedTolerance.value * 60),
        hasNfcTag: nfc,
        isActive: active,
        maxDistanceMeters: parsedRadius.value,
        enforceProximity: mode === "host" ? true : checkDistance,
        queueMode: mode,
      });
      await onSaved();
    } catch (cause) {
      setError((cause as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="fade ad-form">
      <span className="ct-titulo">
        {court ? "Editar quadra" : `Nova quadra${nextNumber ? ` · nº ${nextNumber}` : ""}`}
      </span>

      <Field label="Nome" hint={court ? undefined : "Em branco, vira “Quadra 0N”."}>
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </Field>

      <Group label="Piso">
        <Abas
          rotulo="Piso"
          atual={surface}
          opcoes={SURFACES.map(({ value, label }) => [
            value,
            <Piso key={value} cor={PISO_COLOR[value]}>{label}</Piso>,
          ])}
          onPick={setSurface}
        />
      </Group>

      <Field
        label="Slot de jogo (minutos)"
        hint={`É o relógio que dispara a próxima da fila. ${rangeHint(LIMITS.slotMinutes)}`}
      >
        <input value={slot} onChange={(e) => setSlot(e.target.value)} inputMode="numeric" />
      </Field>

      <Field
        label="Tolerância do check-in (minutos)"
        hint={"Depois de chamado, o grupo tem esse tempo para escanear a quadra. Passou, a vez é "
          + `do próximo. Padrão: 2. ${rangeHint(LIMITS.callWindowMinutes)}`}
      >
        <input value={tolerance} onChange={(e) => setTolerance(e.target.value)} inputMode="decimal" />
      </Field>

      <Field label="Endereço de referência" hint="Onde se chega de carro. Em parque grande não é onde fica a quadra — para isso é o mapa abaixo.">
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Av. Exemplo, 1000 — Bairro"
          autoComplete="off"
          maxLength={200}
         
        />
      </Field>

      <Group
        label="Onde exatamente fica a quadra"
        hint="O ponto laranja é a entrada do parque; o círculo é o raio do check-in."
      >
        <MapPicker
          latitude={position?.latitude ?? null}
          longitude={position?.longitude ?? null}
          onChange={setPosition}
          radiusMeters={checkDistance ? Number(radius) || null : null}
          reference={{ latitude: park.latitude, longitude: park.longitude, label: park.name }}
          query={[address, park.district, park.city].filter(Boolean).join(", ")}
        />
      </Group>

      <Group
        label="Como se entra na fila"
        hint={mode === "host"
          ? "Piloto sem nada na placa: a primeira pessoa com o app abre a fila e os próximos entram pelo QR na tela dela. A distância fica sempre ligada."
          : "Pelo QR impresso na placa ou pelo totem NFC."}
      >
        <Abas
          rotulo="Como se entra na fila"
          atual={mode}
          opcoes={[["fixed_qr", "QR da placa"], ["host", "Anfitrião (piloto)"]]}
          onPick={setMode}
        />
        {court?.queue_mode === "host" && mode === "fixed_qr" && court.host_session_open && (
          <p className="aviso">
            Há uma fila aberta agora. Ao salvar, ela fecha, e os grupos sem app saem dela. Quem tem o app continua.
          </p>
        )}
      </Group>

      {mode === "fixed_qr" && (
        <Toggle label="Exigir estar perto da quadra" checked={checkDistance} onChange={setCheckDistance} />
      )}

      {checkDistance || mode === "host"
        ? (
          <Field
            label="Raio de proximidade (metros)"
            hint={"Distância máxima da quadra para a leitura do QR valer. O padrão é 1000. "
              + rangeHint(LIMITS.maxDistanceMeters)}
          >
            <input value={radius} onChange={(e) => setRadius(e.target.value)} inputMode="numeric" />
          </Field>
        )
        : (
          <p className="aviso">
            Esta quadra aceita leitura de qualquer lugar. Serve para o time
            testar sem sair da mesa. Ligue de volta antes de abrir a quadra ao público — é esta
            verificação que impede alguém de entrar na fila de casa.
          </p>
        )}

      <Toggle label="Tem tag NFC" checked={nfc} onChange={setNfc} />
      {court && <Toggle label="Quadra ativa" checked={active} onChange={setActive} />}

      {error && <p role="alert" className="aviso">{error}</p>}

      <div className="bt-par">
        <button type="button" className="press bt contorno" onClick={onCancel}>
          Cancelar
        </button>
        <button type="button" className="press bt" disabled={busy} onClick={() => void save()}>
          {busy ? "Salvando…" : "Salvar"}
        </button>
      </div>
    </div>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      className="press ad-chave"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
    >
      {label}
      <span>{checked && <Check size={20} />}</span>
    </button>
  );
}
