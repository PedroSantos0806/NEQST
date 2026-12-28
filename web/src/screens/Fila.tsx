import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  partyExitAnswer,
  partyLeave,
  partyScreen,
  scanJoinGroup,
  scanJoinParty,
  scanQueue,
} from "../lib/api";
import { mmss } from "../lib/format";
import { forgetParty, rememberParty, savedParty } from "../lib/party";
import type { PartyScreen, ScanResult, TotemQueueRow, TotemState } from "../lib/types";
import simboloNaFila from "../../../marca/logo/svg/simbolo-verde-e-laranja.svg";
import simbolo from "../../../marca/logo/svg/simbolo-verde-e-limao.svg";
import "../../../marca/tokens.css";
import "./fila.css";

/**
 * A fila no celular de quem entrou pelo QR ou pela tag NFC.
 *
 * Sem conta: a pessoa leu o código impresso na quadra, digitou nome e
 * sobrenome, e é isso. O que a liga à vaga é um segredo guardado no
 * navegador dela — ver a posição, sair da fila e responder a pergunta de
 * saída, e mais nada.
 *
 * Esta tela não manda na quadra: quem manda é o totem. Aqui dá para
 * acompanhar a fila de onde a pessoa estiver, que é a fase 1 do app no
 * handoff — "ler não quer dizer passivo".
 */

const NAME_MIN = 2;
const NAME_MAX = 40;

type Mode = { kind: "join"; scan: ScanResult } | { kind: "watch" } | { kind: "lost" };

/**
 * Os grupos que já estão na fila, para entrar em um deles.
 *
 * Sem aprovação de ninguém: toca no grupo e está dentro, no lugar que o
 * grupo já tem na fila. O tamanho que a pessoa escolheu acima não vale
 * aqui — o tamanho é do grupo. É a mesma coisa que o `+ Entrar` de cada
 * linha do totem, só que no celular.
 *
 * Sem rede de propósito: recebe a fila já lida e desenha, para o teste
 * poder ler o texto sem fingir um banco.
 */
export function Grupos({
  queue,
  ready,
  nameReady,
  onJoin,
}: {
  queue: TotemQueueRow[];
  /** Falso enquanto falta o nome ou uma chamada está em curso. */
  ready: boolean;
  /** Só o nome: é o que decide se vale explicar o que falta fazer. */
  nameReady: boolean;
  onJoin: (entryId: string) => void;
}) {
  const grupos = queue.filter((row) => row.can_join);
  if (grupos.length === 0) return null;

  return (
    <section className="fila-secao">
      <h2>Ou entre em um grupo que já está na fila</h2>
      <p>
        Vocês jogam juntos, no lugar que o grupo já tem na fila. Não precisa de
        aprovação de ninguém.
      </p>

      {grupos.map((row) => (
        <button
          key={row.entry_id}
          type="button"
          className="press fila-btn contorno fila-grupo"
          disabled={!ready}
          onClick={() => onJoin(row.entry_id)}
        >
          <span>
            {row.name}
            <small>
              {row.position}º da fila · {row.label}
            </small>
          </span>
          <span>Entrar</span>
        </button>
      ))}

      {!nameReady && (
        <p className="fila-nota">Escreva o seu nome acima para poder entrar em um grupo.</p>
      )}
    </section>
  );
}

/**
 * A moldura: o símbolo, onde a pessoa está, e o conteúdo.
 *
 * A bolinha do símbolo acompanha a pessoa: laranja enquanto ela espera
 * na fila, limão em jogo e quando não está em fila nenhuma.
 */
function Tela({
  onde,
  naFila = false,
  children,
}: {
  onde?: string;
  naFila?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="fila">
      <div className="fila-topo">
        <img src={naFila ? simboloNaFila : simbolo} alt="Neqst" />
        {onde && <span>{onde}</span>}
      </div>
      {children}
    </div>
  );
}

const horaDe = (iso: string) =>
  new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

/**
 * Acompanhar a fila: primeiro o que é meu, depois a quadra, depois todos.
 *
 * O painel responde a única pergunta que faz alguém abrir esta tela
 * ("quando eu jogo?"), então o número grande é a posição de quem espera,
 * o tempo para entrar de quem foi chamado e o tempo de jogo de quem está
 * em quadra.
 *
 * Sem rede de propósito, como `TotemBoard`: recebe o estado e desenha.
 */
export function Acompanhar({
  data,
  busy,
  error,
  onLeave,
  onExitAnswer,
}: {
  data: PartyScreen;
  busy: boolean;
  error?: string | null;
  onLeave: () => void;
  onExitAnswer: (back: boolean) => void;
}) {
  const me = data.my_party;
  const playing = me.is_playing;
  const paused = data.state === "paused";
  const called = data.state === "changeover" && data.next?.entry_id === me.entry_id;
  const next = !playing && me.position === 1;
  const mine = data.queue.find((row) => row.entry_id === me.entry_id);

  const title = playing
    ? "É a sua vez — bom jogo!"
    : called
      ? "É a sua vez, pode entrar"
      : next
        ? "Você é o próximo"
        : me.position
          ? "Sua posição na fila"
          : "Você está na fila";

  // Em quadra com a quadra pausada não há tempo de jogo correndo.
  const big = playing
    ? paused
      ? null
      : mmss(data.remaining_seconds)
    : called
      ? mmss(data.changeover_left)
      : me.position
        ? `${me.position}º`
        : null;

  const detail = playing
    ? paused
      ? "A quadra está pausada."
      : "de jogo pela frente"
    : called
      ? "para entrar na quadra"
      : paused
        ? "A previsão volta depois da pausa."
        : mine?.eta_at
          ? `Previsão de entrar às ${horaDe(mine.eta_at)}`
          : null;

  const companions = me.members.filter((m) => m.name !== me.my_name).map((m) => m.name);

  const panel = [
    "fila-painel",
    called || next ? "is-vez" : "",
    playing || called ? "is-longo" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <Tela onde={data.court.strip} naFila={!playing}>
      <section className={panel}>
        <h1>{title}</h1>
        {big && (
          <div className="fila-numero" role={playing || called ? "timer" : undefined}>
            {big}
          </div>
        )}
        {detail && <p className="fila-previsao">{detail}</p>}
        <p className="fila-quem">
          {me.in_group
            ? `${me.my_name}, com ${companions.join(", ")} · ${me.label}`
            : `${me.name} · ${me.label}`}
        </p>
      </section>

      {me.can_answer_exit && (
        <section className="fila-saida">
          <p>{me.name}, acabou seu tempo. Quer sair ou voltar pro fim da fila?</p>
          <div>
            <button
              type="button"
              className="press fila-btn claro"
              disabled={busy}
              onClick={() => onExitAnswer(true)}
            >
              Voltar pra fila
            </button>
            <button
              type="button"
              className="press fila-btn contorno"
              disabled={busy}
              onClick={() => onExitAnswer(false)}
            >
              Sair
            </button>
          </div>
        </section>
      )}

      {/* Quem está em quadra, ou foi chamado, já leu isto no painel. */}
      {((!playing && !called) || paused) && <Quadra data={data} />}

      {/* A fila inteira: a pessoa confere a posição sem ir até a quadra. */}
      <section className="fila-lista">
        <header>
          <h2>Fila</h2>
          <span>{data.queue_count === 0 ? "vazia" : `${data.queue_count} na espera`}</span>
        </header>
        <ol>
          {data.queue.map((row) => (
            <li
              key={row.entry_id}
              className={row.entry_id === me.entry_id ? "fila-linha minha" : "fila-linha"}
            >
              <span className="pos">{row.position}</span>
              <span style={{ minWidth: 0 }}>
                <span className="nome">{row.name}</span>
                <span className="rotulo">
                  {row.entry_id === me.entry_id ? `${row.label} · você` : row.label}
                </span>
              </span>
              <span className={row.eta_seconds === null ? "hora sem" : "hora"}>
                {row.eta_seconds === null
                  ? "depois da pausa"
                  : row.eta_at
                    ? horaDe(row.eta_at)
                    : "—"}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <div className="fila-sair">
        {error && <div role="alert" className="fila-erro">{error}</div>}
        <button
          type="button"
          className="press fila-btn contorno"
          disabled={busy}
          onClick={onLeave}
        >
          {playing
            ? "Encerrar e sair da quadra"
            : me.in_group
              ? "Sair do grupo"
              : "Sair da fila"}
        </button>
        <p className="fila-nota">
          Esta tela acompanha a fila. Quem pausa a quadra e quem confirma a entrada é o totem
          que fica nela.
        </p>
      </div>
    </Tela>
  );
}

/** O estado da quadra, com as palavras do totem. */
function Quadra({ data }: { data: PartyScreen }) {
  const { state } = data;
  const tone = state === "paused" ? " is-pausada" : state === "free" ? " is-livre" : "";

  return (
    <section className={`fila-quadra${tone}`}>
      <span className="estado">
        {state === "paused" && (
          <svg className="fila-pausa" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 3h5v18H5zM14 3h5v18h-5z" />
          </svg>
        )}
        {state === "paused"
          ? `Pausada · ${data.pause?.label ?? ""}`
          : state === "changeover"
            ? "Trocando de jogo"
            : state === "free"
              ? "Quadra livre"
              : "Em jogo, faltam"}
      </span>
      {state !== "free" && (
        <span className="tempo" role="timer">
          {state === "paused"
            ? mmss(data.pause?.seconds ?? 0)
            : state === "changeover"
              ? mmss(data.changeover_left)
              : mmss(data.remaining_seconds)}
        </span>
      )}
      <span className="detalhe">
        {state === "paused"
          ? "A fila está parada e volta a andar quando a quadra for liberada no totem."
          : state === "changeover"
            ? `Entra: ${data.next?.name ?? "o próximo da fila"}`
            : data.playing
              ? `Em quadra: ${data.playing.name} · ${data.playing.label}`
              : "Ninguém em quadra agora."}
      </span>
    </section>
  );
}

export function Fila() {
  const location = useLocation();
  const navigate = useNavigate();

  const handoff = (location.state as { scan?: ScanResult } | null)?.scan ?? null;
  const [mode, setMode] = useState<Mode>(() => {
    if (handoff) return { kind: "join", scan: handoff };
    return savedParty() ? { kind: "watch" } : { kind: "lost" };
  });

  const [name, setName] = useState("");
  const [size, setSize] = useState(2);
  // A fila da quadra, lida com o scan token SEM gastá-lo: é o que deixa
  // a pessoa escolher entre criar uma party e entrar num grupo.
  const [court, setCourt] = useState<TotemState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<PartyScreen | null>(null);
  const [, setTick] = useState(0);

  // O scan token vale 30 segundos e é de uso único: consumido aqui, não
  // pode voltar pela navegação. Limpa o state da rota na entrada.
  useEffect(() => {
    if (handoff) navigate(location.pathname, { replace: true, state: null });
  }, [handoff, location.pathname, navigate]);

  useEffect(() => {
    if (mode.kind !== "join") return;
    let alive = true;
    scanQueue(mode.scan.scanToken)
      .then((value) => { if (alive) setCourt(value); })
      .catch(() => { if (alive) setCourt(null); });
    return () => { alive = false; };
  }, [mode]);

  const refresh = useCallback(async () => {
    const saved = savedParty();
    if (!saved) return;
    try {
      setData(await partyScreen(saved.token));
      setError(null);
    } catch (cause) {
      // Vaga que saiu da fila (o tempo acabou, o admin removeu, a pessoa
      // saiu noutro aparelho): o token não vale mais, e insistir só
      // mostraria erro para sempre.
      forgetParty();
      setMode({ kind: "lost" });
      setError((cause as Error).message);
    }
  }, []);

  useEffect(() => {
    if (mode.kind !== "watch") return;
    void refresh();
    const id = setInterval(() => void refresh(), 10_000);
    return () => clearInterval(id);
  }, [mode.kind, refresh]);

  // Relógio de 1 segundo, para os contadores andarem entre leituras.
  useEffect(() => {
    if (mode.kind !== "watch") return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [mode.kind]);

  async function join() {
    if (mode.kind !== "join") return;
    const clean = name.trim();
    if (clean.length < NAME_MIN) return;

    setBusy(true);
    try {
      const result = await scanJoinParty(mode.scan.scanToken, clean, size);
      rememberParty({
        token: result.party_token,
        courtId: result.court_id,
        name: result.party_name,
        size: result.party_size,
      });
      setMode({ kind: "watch" });
      setError(null);
      await refresh();
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function joinGroup(entryId: string) {
    if (mode.kind !== "join") return;
    const clean = name.trim();
    if (clean.length < NAME_MIN) return;

    setBusy(true);
    try {
      const result = await scanJoinGroup(mode.scan.scanToken, entryId, clean);
      rememberParty({
        token: result.party_token,
        courtId: result.court_id,
        name: clean,
        size: result.party_size,
      });
      setMode({ kind: "watch" });
      setError(null);
      await refresh();
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function leave() {
    const saved = savedParty();
    if (!saved) return;
    const party = data?.my_party;
    const pergunta = party?.in_group
      ? "Sair do grupo? Quem ficar continua na fila, e para voltar você escaneia o QR de novo."
      : "Sair da fila? Para voltar você precisa escanear o QR de novo.";
    if (!window.confirm(pergunta)) return;

    setBusy(true);
    try {
      await partyLeave(saved.token);
      forgetParty();
      setMode({ kind: "lost" });
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function answerExit(back: boolean) {
    const saved = savedParty();
    if (!saved) return;
    setBusy(true);
    try {
      await partyExitAnswer(saved.token, back);
      if (!back) forgetParty();
      await refresh();
      if (!back) setMode({ kind: "lost" });
    } catch (cause) {
      setError((cause as Error).message);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  // ------------------------------------------------------------------
  if (mode.kind === "lost") {
    return (
      <Tela>
        <div className="fila-vazia">
          <h1>Você não está em nenhuma fila</h1>
          <p>
            {error
              ?? "Escaneie o QR Code da quadra, ou use o totem que fica nela, para entrar na fila."}
          </p>
        </div>
      </Tela>
    );
  }

  if (mode.kind === "join") {
    const ready = name.trim().length >= NAME_MIN;
    return (
      <Tela onde={mode.scan.court.name.toUpperCase()}>
        <header className="fila-secao">
          <h1>Entrar na fila</h1>
          <p>Sem cadastro: escreva como a quadra vai te chamar e quantas pessoas vão jogar.</p>
        </header>

        <label className="fila-campo">
          Seu nome e sobrenome
          <input
            value={name}
            onChange={(event) => setName(event.target.value.slice(0, NAME_MAX))}
            maxLength={NAME_MAX}
            autoComplete="name"
            autoCapitalize="words"
            placeholder="Ex.: Marina Souza"
          />
        </label>

        <div className="fila-campo">
          Quantas pessoas vão jogar
          <div className="fila-contador">
            <button
              type="button"
              className="press"
              onClick={() => setSize((n) => Math.max(1, n - 1))}
              aria-label="Menos uma pessoa"
            >
              −
            </button>
            <span>{size}</span>
            <button
              type="button"
              className="press"
              onClick={() => setSize((n) => Math.min(20, n + 1))}
              aria-label="Mais uma pessoa"
            >
              +
            </button>
          </div>
          <p className="fila-nota">
            {size > 4
              ? `Vocês têm os mesmos minutos de quadra para revezar entre as ${size} pessoas.`
              : "Conte todo mundo, você incluso. Dá para passar de 4."}
          </p>
        </div>

        {error && <div role="alert" className="fila-erro">{error}</div>}

        <button
          type="button"
          className="press fila-btn"
          disabled={!ready || busy}
          onClick={() => void join()}
        >
          {busy ? "Entrando…" : "Entrar na fila"}
        </button>

        <Grupos
          queue={court?.queue ?? []}
          ready={ready && !busy}
          nameReady={ready}
          onJoin={(entryId) => void joinGroup(entryId)}
        />
      </Tela>
    );
  }

  // ------------------------------------------------------------------
  if (!data) {
    return (
      <Tela>
        <div className="fila-vazia" role="status">Carregando a fila…</div>
      </Tela>
    );
  }

  return (
    <Acompanhar
      data={data}
      busy={busy}
      error={error}
      onLeave={() => void leave()}
      onExitAnswer={(back) => void answerExit(back)}
    />
  );
}
