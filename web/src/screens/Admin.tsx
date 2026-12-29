import { useEffect, useRef, useState } from "react";
import {
  adminOverview,
  adminSetRole,
  adminUpsertPark,
  adminUsers,
  courtDevices,
  courtQr,
  createCourtDevice,
  revokeCourtDevice,
} from "../lib/api";
import { ErrorState, Loading } from "../components/ui";
import { ChevronRight, Close, Pin, Search, Warn } from "../components/icons";
import { Marca, Piso, Topo } from "../components/Topo";
import { PISO_COLOR } from "../lib/format";
import { AdminPilot } from "./AdminPilot";
import { Abas, CourtForm, ParkForm } from "./admin-forms";
import type {
  AdminCourt,
  AdminOverview,
  AdminPark,
  AdminUser,
  CourtDevice,
  CourtQr,
  NewCourtDevice,
} from "../lib/types";
import "../admin.css";

type Tab = "quadras" | "pessoas" | "piloto";

export function Admin() {
  const [tab, setTab] = useState<Tab>("quadras");
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      setData(await adminOverview());
    } catch (cause) {
      setError(cause as Error);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (error) {
    return (
      <Marca>
        <ErrorState
          title="Não conseguimos abrir a administração"
          detail={error.message}
          onRetry={load}
        />
      </Marca>
    );
  }
  if (!data) return <Marca><Loading what="Carregando a administração" /></Marca>;

  const { parks, courts, users } = data.totals;

  return (
    <Marca>
      <div className="pg ad">
        <Topo volta={{ para: "/", texto: "Parques" }} />

        <div className="pg-abre">
          <h1>Administração</h1>
        </div>

        <div className="numeros painel">
          <span><b>{parks}</b>{parks === 1 ? "Parque" : "Parques"}</span>
          <span><b>{courts}</b>{courts === 1 ? "Quadra" : "Quadras"}</span>
          <span><b>{users}</b>{users === 1 ? "Pessoa" : "Pessoas"}</span>
        </div>

        <Abas
          rotulo="Seção"
          atual={tab}
          opcoes={[["quadras", "Quadras"], ["pessoas", "Pessoas"], ["piloto", "Piloto"]]}
          onPick={setTab}
        />

        {notice && <p role="status" className="aviso">{notice}</p>}

        {tab === "quadras" && <Courts data={data} onChanged={load} onNotice={setNotice} />}
        {tab === "pessoas" && <People onNotice={setNotice} />}
        {tab === "piloto" && <AdminPilot data={data} />}
      </div>
    </Marca>
  );
}

// =====================================================================
// Parques e quadras
// =====================================================================

function Courts({
  data,
  onChanged,
  onNotice,
}: {
  data: AdminOverview;
  onChanged: () => Promise<void>;
  onNotice: (text: string) => void;
}) {
  const [newPark, setNewPark] = useState(false);

  return (
    <div className="pg-lista">
      {data.parks.map((park) => (
        <ParkCard key={park.id} park={park} onChanged={onChanged} onNotice={onNotice} />
      ))}

      {data.parks.length === 0 && !newPark && (
        <p className="pg-vazio">
          Nenhum parque ainda. Cadastre o primeiro para que o app tenha o que mostrar.
        </p>
      )}

      {newPark
        ? (
          <ParkForm
            onCancel={() => setNewPark(false)}
            onSaved={async () => {
              setNewPark(false);
              onNotice("Parque criado.");
              await onChanged();
            }}
          />
        )
        : (
          <button type="button" className="press bt ad-principal" onClick={() => setNewPark(true)}>
            Novo parque
          </button>
        )}
    </div>
  );
}

function ParkCard({
  park,
  onChanged,
  onNotice,
}: {
  park: AdminPark;
  onChanged: () => Promise<void>;
  onNotice: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [addingCourt, setAddingCourt] = useState(false);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);

  // Recolher o parque desmonta o formulário aberto, e com ele tudo o
  // que já foi digitado — nome, endereço e o alfinete marcado no mapa.
  // Um toque sem querer no cabeçalho jogava fora um minuto de trabalho
  // sem perguntar nada. Agora o cabeçalho avisa em vez de obedecer.
  const formOpen = editing || addingCourt;

  function toggleOpen() {
    if (open && formOpen) {
      setBlocked(true);
      return;
    }
    setBlocked(false);
    setOpen((value) => !value);
  }

  async function toggleActive() {
    setBusy(true);
    try {
      await adminUpsertPark({ id: park.id, isActive: !park.is_active });
      onNotice(park.is_active ? "Parque desativado." : "Parque reativado.");
      await onChanged();
    } catch (cause) {
      onNotice((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ct">
      <button
        type="button"
        className="press ad-parque"
        onClick={toggleOpen}
        aria-expanded={open}
      >
        <span>
          <span className="pq-nome">{park.name}</span>
          <span className="piso">
            <Pin size={20} />
            {park.district ?? park.city ?? "sem bairro"} · {park.courts.length}{" "}
            {park.courts.length === 1 ? "quadra" : "quadras"}
          </span>
        </span>
        {!park.is_active && <span className="ad-etiqueta">Inativo</span>}
        <ChevronRight size={20} className="ad-seta" />
      </button>

      {open && (
        <div className="fade pg-lista">
          {blocked && (
            <p role="alert" className="aviso">
              Há um formulário aberto aqui dentro. <strong>Salve ou cancele</strong> antes de
              fechar o parque — fechar agora descartaria o que você já preencheu.
            </p>
          )}
          {editing
            ? (
              <ParkForm
                park={park}
                onCancel={() => { setEditing(false); setBlocked(false); }}
                onSaved={async () => {
                  setEditing(false);
                  setBlocked(false);
                  onNotice("Parque atualizado.");
                  await onChanged();
                }}
              />
            )
            : (
              <div className="bt-par">
                <button type="button" className="press bt contorno curto" onClick={() => setEditing(true)}>
                  Editar parque
                </button>
                <button type="button" className="press bt contorno curto" disabled={busy} onClick={() => void toggleActive()}>
                  {park.is_active ? "Desativar" : "Reativar"}
                </button>
              </div>
            )}

          {park.courts.map((court) => (
            <CourtRow key={court.id} court={court} park={park} onChanged={onChanged} onNotice={onNotice} />
          ))}

          {addingCourt
            ? (
              <CourtForm
                park={park}
                nextNumber={Math.max(0, ...park.courts.map((c) => c.court_number)) + 1}
                onCancel={() => { setAddingCourt(false); setBlocked(false); }}
                onSaved={async () => {
                  setAddingCourt(false);
                  setBlocked(false);
                  onNotice("Quadra criada.");
                  await onChanged();
                }}
              />
            )
            : (
              <button type="button" className="press bt contorno" onClick={() => setAddingCourt(true)}>
                Adicionar quadra
              </button>
            )}
        </div>
      )}
    </div>
  );
}

function CourtRow({
  court,
  park,
  onChanged,
  onNotice,
}: {
  court: AdminCourt;
  park: AdminPark;
  onChanged: () => Promise<void>;
  onNotice: (text: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [qr, setQr] = useState<CourtQr | null>(null);
  const [busy, setBusy] = useState(false);
  const [devices, setDevices] = useState<CourtDevice[] | null>(null);
  const [fresh, setFresh] = useState<NewCourtDevice | null>(null);

  async function showQr() {
    setBusy(true);
    try {
      setQr(await courtQr(court.id));
    } catch (cause) {
      onNotice((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function withBusy(work: () => Promise<void>) {
    setBusy(true);
    try {
      await work();
    } catch (cause) {
      onNotice((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const showTotems = () => withBusy(async () => {
    setDevices(await courtDevices(court.id));
    setFresh(null);
  });

  const addTotem = () => withBusy(async () => {
    const created = await createCourtDevice(court.id, `Totem da ${court.name}`);
    setFresh(created);
    setDevices(await courtDevices(court.id));
    onNotice("Link do totem criado. Copie agora: ele aparece uma única vez.");
  });

  const dropTotem = (device: CourtDevice) => {
    if (!window.confirm(`Revogar o link de "${device.label ?? "totem"}"? O aparelho para de funcionar na hora.`)) return;
    void withBusy(async () => {
      await revokeCourtDevice(device.device_id);
      setDevices(await courtDevices(court.id));
      onNotice("Link revogado.");
    });
  };

  return (
    <div className="ad-quadra">
      <div className="ct-linha">
        <span className="ct-titulo">{court.name}</span>
        {!court.is_active && <span className="ad-etiqueta">Inativa</span>}
        <Piso cor={PISO_COLOR[court.surface]}>{court.surface_label}</Piso>
      </div>

      <span className="nota">
        Slot de {court.slot_minutes} min · tolerância {Math.round((court.call_window_seconds ?? 120) / 6) / 10} min
        · {court.queue_length} na fila
        {court.has_nfc_tag ? " · NFC" : ""}
        {typeof court.max_distance_meters === "number"
          && court.max_distance_meters !== 1000
          && ` · raio ${court.max_distance_meters} m`}
      </span>

      {court.queue_mode === "host" && (
        <span className="nota">
          Modo anfitrião (piloto) · {court.host_session_open ? "fila aberta agora" : "sem fila aberta"}
        </span>
      )}

      {court.enforce_proximity === false && (
        <span className="aviso ad-alerta">
          <Warn size={20} />
          Sem verificação de distância: só para testes
        </span>
      )}

      {editing
        ? (
          <CourtForm
            court={court}
            park={park}
            onCancel={() => setEditing(false)}
            onSaved={async () => {
              setEditing(false);
              onNotice("Quadra atualizada.");
              await onChanged();
            }}
          />
        )
        : (
          <div className="ad-botoes">
            <button type="button" className="press bt contorno curto" onClick={() => setEditing(true)}>
              Editar
            </button>
            <button type="button" className="press bt contorno curto" disabled={busy} onClick={() => void showQr()}>
              {busy ? "Gerando…" : "Ver QR"}
            </button>
            <button type="button" className="press bt contorno curto" disabled={busy} onClick={() => void showTotems()}>
              Totem
            </button>
          </div>
        )}

      {qr && <QrPanel qr={qr} onClose={() => setQr(null)} />}

      {devices && (
        <TotemPanel
          courtName={court.name}
          devices={devices}
          fresh={fresh}
          busy={busy}
          onAdd={() => void addTotem()}
          onRevoke={dropTotem}
          onClose={() => { setDevices(null); setFresh(null); }}
        />
      )}
    </div>
  );
}

/**
 * O totem da quadra.
 *
 * O link aparece UMA vez, na criação. Depois o banco só tem o hash —
 * perdeu, gera outro e revoga o antigo. É a mesma regra do segredo do
 * QR, pelo mesmo motivo: o que não é guardado não vaza.
 *
 * O aparelho não entra com conta nenhuma: se o totem do parque for
 * levado, não vai sessão de admin com ele.
 */
function TotemPanel({
  courtName,
  devices,
  fresh,
  busy,
  onAdd,
  onRevoke,
  onClose,
}: {
  courtName: string;
  devices: CourtDevice[];
  fresh: NewCourtDevice | null;
  busy: boolean;
  onAdd: () => void;
  onRevoke: (device: CourtDevice) => void;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const link = fresh ? new URL(fresh.path, window.location.origin).toString() : null;

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="fade ad-painel">
      <div className="ct-linha">
        <span className="ct-titulo">Totem da {courtName}</span>
        <button type="button" className="press fl-tira" onClick={onClose} aria-label="Fechar">
          <Close size={20} />
        </button>
      </div>

      <p className="nota">
        O totem é por onde a pessoa entra na fila, com nome e
        sobrenome, e por onde a quadra é pausada para manutenção. Ele fica aberto o
        dia inteiro na quadra, em modo quiosque, sem conta de ninguém.
      </p>

      {fresh && link && (
        <div className="ad-link" data-segura>
          <span>Abra este link no totem: ele aparece uma única vez.</span>
          <code>{link}</code>
          <button type="button" className="press bt contorno curto" onClick={() => void copy()}>
            {copied ? "Copiado!" : "Copiar o link"}
          </button>
        </div>
      )}

      {devices.length === 0
        ? <span className="nota">Nenhum totem nesta quadra ainda.</span>
        : (
          <div className="ad-linhas">
            {devices.map((device) => (
              <div key={device.device_id} className="ct-linha">
                <span className="fl-quem">
                  <span>{device.label ?? "Totem"}</span>
                  <span className="nota">{device.awake ? "Aceso" : "Sem sinal"}</span>
                </span>
                <button
                  type="button"
                  className="press bt contorno curto"
                  disabled={busy}
                  onClick={() => onRevoke(device)}
                >
                  Revogar
                </button>
              </div>
            ))}
          </div>
        )}

      <button type="button" className="press bt contorno" disabled={busy} onClick={onAdd}>
        {busy ? "Gerando…" : "Gerar link de um totem"}
      </button>
    </div>
  );
}

/**
 * O QR da quadra, pronto para imprimir e colar no poste da rede.
 *
 * Desde a Sprint 10 o QR carrega o LINK DA FILA daquela quadra, e nada
 * mais: quem aponta a câmera cai na mesma tela do tablet e entra na
 * fila digitando nome e sobrenome. Antes ele carregava uma URL assinada
 * que a borda conferia junto com o GPS — o que exigia conta, dava erro
 * no celular de quem não tem, e para uma placa pública protegia pouco.
 *
 * O link usa o slug (`/fila/ibira-3`) quando a quadra tem um: o QR fica
 * com menos módulos, lê de mais longe, e dá para digitar à mão quando a
 * câmera não colabora.
 */
function QrPanel({ qr, onClose }: { qr: CourtQr; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  const filaUrl = new URL(`/fila/${qr.slug ?? qr.courtId}`, window.location.origin).toString();

  useEffect(() => {
    let alive = true;
    // Carregado sob demanda: quem nunca abre a administração não baixa
    // o gerador de QR.
    void import("qrcode")
      .then(({ default: QRCode }) => {
        if (!alive || !canvas.current) return;
        return QRCode.toCanvas(canvas.current, filaUrl, {
          width: 240,
          margin: 1,
          color: { dark: "#0F271D", light: "#FFFFFF" },
          errorCorrectionLevel: "M",
        });
      })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [filaUrl]);

  return (
    <div className="fade ad-painel">
      <div className="ct-linha">
        <span className="ct-titulo">{qr.name} · versão {qr.version}</span>
        <button type="button" className="press fl-tira" onClick={onClose} aria-label="Fechar">
          <Close size={20} />
        </button>
      </div>

      {failed
        ? <p role="alert">Não foi possível desenhar o QR aqui. Use o endereço abaixo.</p>
        : <canvas ref={canvas} className="ad-qr" />}

      {/*
        O mesmo endereço serve para a tag NFC: quem for gravar escreve
        como registro de URL, e a leitura cai no mesmo lugar do QR.
      */}
      <code>{filaUrl}</code>

      <div className="bt-par">
        <button
          type="button"
          className="press bt contorno curto"
          onClick={() => void navigator.clipboard?.writeText(filaUrl)}
        >
          Copiar endereço
        </button>
        <button type="button" className="press bt contorno curto" onClick={() => window.print()}>
          Imprimir
        </button>
      </div>

      <p className="nota">
        Cole na quadra. A câmera do celular abre a fila desta quadra, com o botão de
        entrar, sem conta e sem instalar nada. Para a tag NFC, grave este mesmo endereço.
        Os QRs antigos continuam valendo.
      </p>
    </div>
  );
}

// =====================================================================
// Pessoas
// =====================================================================

function People({ onNotice }: { onNotice: (text: string) => void }) {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function load(search: string) {
    try {
      setUsers(await adminUsers(search));
    } catch (cause) {
      onNotice((cause as Error).message);
    }
  }

  useEffect(() => {
    const id = setTimeout(() => void load(query), 250);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  async function setRole(user: AdminUser, role: "player" | "staff") {
    setBusy(user.user_id);
    try {
      await adminSetRole(user.user_id, role);
      onNotice(
        role === "staff"
          ? `${user.full_name ?? user.username} agora pode moderar quadras.`
          : `${user.full_name ?? user.username} voltou a ser jogador.`,
      );
      await load(query);
    } catch (cause) {
      onNotice((cause as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="pg-lista">
      <div className="ad-busca">
        <Search size={20} />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Nome, @usuário ou e-mail"
          aria-label="Buscar pessoas"
        />
      </div>

      {!users
        ? <Loading what="Carregando pessoas" />
        : users.length === 0
          ? <p className="pg-vazio">Ninguém encontrado.</p>
          : users.map((user) => (
            <div key={user.user_id} className="fl ad-pessoa">
              <span className="ad-iniciais" aria-hidden="true">{user.initials}</span>
              <span className="fl-quem">
                <span className="fl-nome">{user.full_name ?? user.username}</span>
                <span>{user.email}</span>
                <span>
                  {user.role === "admin" ? "Administrador" : user.role === "staff" ? "Moderador" : "Jogador"}
                  {user.state !== "free" ? ` · ${user.state === "playing" ? "em quadra" : "na fila"}` : ""}
                </span>
              </span>

              {user.role !== "admin" && (
                <button
                  type="button"
                  className="press bt contorno curto"
                  disabled={busy === user.user_id}
                  onClick={() => void setRole(user, user.role === "staff" ? "player" : "staff")}
                >
                  {user.role === "staff" ? "Tirar moderação" : "Tornar moderador"}
                </button>
              )}
            </div>
          ))}

      <p className="nota">
        Moderador pode encerrar partidas travadas, chamar o próximo e aprovar fotos.
        O administrador é um só: para trocar, é preciso mexer no banco.
      </p>
    </div>
  );
}
