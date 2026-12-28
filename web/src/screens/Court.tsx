import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useLiveCourt, useTicker } from "../hooks/useLiveCourt";
import { useAuth } from "../hooks/useAuth";
import { savedParty } from "../lib/party";
import { espera, eta, mmss, PISO_COLOR } from "../lib/format";
import { rememberCourt, rememberPark } from "../lib/nav";
import { ErrorState, Loading } from "../components/ui";
import { Marca, Piso, Topo } from "../components/Topo";
import { RacketStack } from "../components/Racket";
import { BottomNav } from "../components/BottomNav";
import { CallOverlay, StartedOverlay, SuccessOverlay } from "../components/Overlays";
import { Pin, Players, QrIcon, ScanFrame } from "../components/icons";
import { ScanOverlay } from "./ScanOverlay";
import { JoinSheet, type JoinOutcome } from "./JoinSheet";
import { AskForQr, HostOpenSheet, HostPanel, InviteQr } from "./Host";
import { cancelJoinRequest, checkIn, confirmAtCourt, decideJoinRequest, finishTurn, leaveQueue, nudgeCourt, setMatchTime } from "../lib/api";
import { useMe } from "../hooks/useMe";
import { stepMatchMinutes } from "../lib/limits";
import { LocationError } from "../lib/geo";
import type { CourtScreen, MyGroup, MyJoinRequest, QueueItem, ScanResult } from "../lib/types";

type Flow =
  | { kind: "none" }
  | { kind: "scan"; purpose: "join" | "start" }
  | { kind: "join"; scan: ScanResult; method: "qr" | "nfc" }
  | { kind: "success"; item: QueueItem }
  | { kind: "started" }
  | { kind: "call" }
  | { kind: "host-open" }
  | { kind: "invite" };

export function Court() {
  const { courtId } = useParams<{ courtId: string }>();
  const { session } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { data, error, loading, refresh } = useLiveCourt(courtId);
  const [flow, setFlow] = useState<Flow>({ kind: "none" });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const isAdmin = useMe()?.profile?.role === "admin";
  const calledFor = useRef<string | null>(null);
  const nudgedFor = useRef<string | null>(null);
  const timers = useRef<number[]>([]);

  useTicker(Boolean(data?.is_live || data?.my_entry?.is_called || data?.is_handover || data?.is_paused));

  // A barra inferior precisa saber onde o jogador está.
  useEffect(() => {
    if (data) {
      rememberPark(data.park.id);
      rememberCourt(data.park.id, data.court.id);
    }
  }, [data]);

  // Chamaram o nosso grupo: a tela cheia do protótipo aparece uma vez
  // por chamada — depois dela o cartão na própria quadra basta.
  useEffect(() => {
    const entry = data?.my_entry;
    if (!entry?.is_called) return;
    if (calledFor.current === entry.entry_id) return;
    calledFor.current = entry.entry_id;
    setFlow({ kind: "call" });
  }, [data]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  /**
   * A troca acabou e o turno do próximo precisa começar.
   *
   * O cron do banco roda de minuto em minuto: esperar por ele faria a
   * contagem zerar na tela e nada acontecer por até um minuto. Quem
   * está com a quadra aberta avisa o banco na hora — e o banco só
   * executa o que já estava vencido, então isso não pula a vez de
   * ninguém. Uma vez por prazo.
   */
  useEffect(() => {
    const change = data?.handover;
    if (!data?.is_handover || !change || !courtId) return;
    if (nudgedFor.current === change.until) return;

    const wait = Math.max(0, new Date(change.until).getTime() - Date.now());
    const id = window.setTimeout(() => {
      nudgedFor.current = change.until;
      void nudgeCourt(courtId).catch(() => undefined).then(() => void refresh());
    }, wait + 400);

    return () => window.clearTimeout(id);
  }, [data, courtId, refresh]);

  /**
   * Chegou do QR impresso com a leitura já validada: abre a folha de
   * entrar na fila direto, em vez de pedir uma segunda leitura. O
   * estado é consumido na hora — recarregar a página não deve repetir
   * isso com um token já gasto.
   */
  useEffect(() => {
    const handoff = location.state as
      | { scan?: ScanResult; method?: "qr" | "nfc"; openScan?: boolean }
      | null;
    if (!handoff?.scan && !handoff?.openScan) return;

    navigate(location.pathname, { replace: true, state: null });

    // Veio da barra inferior: abre a câmera em vez da folha.
    if (!handoff.scan) {
      setFlow({ kind: "scan", purpose: "join" });
      return;
    }

    const expired = new Date(handoff.scan.expiresAt).getTime() <= Date.now();
    if (expired) return;

    setFlow({ kind: "join", scan: handoff.scan, method: handoff.method ?? "qr" });
  }, [location.state, location.pathname, navigate]);

  function later(fn: () => void, ms: number) {
    timers.current.push(window.setTimeout(fn, ms));
  }

  if (error) {
    return (
      <Marca>
        <ErrorState title="Não conseguimos carregar a quadra" detail={error.message} onRetry={refresh} />
      </Marca>
    );
  }
  if (loading || !data) return <Marca><Loading what="Carregando a quadra" /></Marca>;

  const court = data.court;
  const match = data.match;
  const live = Boolean(match?.is_live);
  const mine = data.my_entry;
  const group = data.my_group;
  const request = data.my_request;
  // Piloto sem nada na placa: entra-se pelo QR na tela de alguém da
  // fila, e o check-in é o botão "Entrando na quadra".
  const hostMode = court.queue_mode === "host";
  const host = data.host ?? null;

  const now = Date.now();
  const remaining = live && match
    ? Math.max(0, Math.floor((new Date(match.expires_at).getTime() - now) / 1000))
    : 0;

  // A troca de turno, agora em uma forma só: 1 min 30 s para quem jogou
  // sair e quem entra ocupar a quadra, e no fim dela o turno começa
  // sozinho. Contada a partir do horário que o servidor mandou, não do
  // número: a tela fica aberta e o relógio precisa andar entre dois
  // refetches.
  const handover = data.handover ?? null;
  const trading = Boolean(data.is_handover && handover);
  const paused = Boolean(data.is_paused);
  const changeLeft = handover
    ? Math.max(0, Math.floor((new Date(handover.until).getTime() - now) / 1000))
    : 0;

  // Quem abre a quadra sem conta: lê tudo, e escreve pelo totem ou pelo
  // QR impresso. Não é um estado de erro — desde o totem é o normal.
  const visitor = !session;
  const myParty = visitor ? savedParty() : null;

  const playingHere = group?.status === "playing";
  const needsMyCheckIn = Boolean(playingHere && !group?.checked_in);
  const nextUpHere = Boolean(mine && !mine.is_called && mine.position === 1 && live);
  const joinedElsewhere = Boolean(!group && data.my_state.state !== "free" && data.my_state.court_id !== court.id);

  async function act(action: () => Promise<unknown>, done?: string) {
    setBusy(true);
    try {
      await action();
      await refresh();
      if (done) setNotice(done);
    } catch (cause) {
      setNotice((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  /**
   * Administração: tirar um grupo da fila.
   *
   * O caso real é o grupo que foi embora sem sair da fila — sem isso
   * ele volta a ocupar a quadra a cada rodada e ninguém de fora entende
   * por quê. Pergunta antes porque é a vez de outra pessoa que está
   * sendo apagada.
   */
  function onRemoveFromQueue(item: QueueItem) {
    const who = item.team_label ?? "este grupo";
    if (!window.confirm(`Tirar ${who} da fila da ${court.name}?`)) return;
    void act(() => leaveQueue(item.entry_id, "removido_pelo_admin"), `${who} saiu da fila.`);
  }

  function onLeave() {
    if (!group) return;
    const alone = group.group_size <= 1;
    const question = playingHere
      ? alone
        ? "Sair da quadra? O turno acaba e a vez passa para o próximo."
        : "Sair do grupo? O turno continua com os outros."
      : alone
        ? "Sair da fila? Você perde a posição."
        : "Sair do grupo? A vaga continua com os outros.";
    if (!confirm(question)) return;
    calledFor.current = null;
    void act(() => leaveQueue(group.entry_id), alone ? "Você saiu da fila." : "Você saiu do grupo.");
  }

  function onFinish() {
    if (!match || !confirm("Devolver a quadra agora? O turno acaba para o grupo todo.")) return;
    void act(() => finishTurn(match.match_id), "Turno encerrado. O próximo da fila foi chamado.");
  }

  // Leitura válida: ou abre a folha da fila, ou faz o check-in.
  async function onRead(result: ScanResult, method: "qr" | "nfc") {
    if (result.purpose === "join") {
      setFlow({ kind: "join", scan: result, method });
      return;
    }
    await finishCheckIn(result.scanToken);
  }

  /**
   * Na quadra com placa, o check-in é escanear o QR ou o NFC. No modo
   * anfitrião não há o que escanear: o botão manda a localização, e o
   * servidor confere a distância antes de começar o turno.
   */
  async function startCheckIn() {
    if (!hostMode) {
      setFlow({ kind: "scan", purpose: "start" });
      return;
    }
    setBusy(true);
    try {
      const scan = await confirmAtCourt(court.id, "start");
      await finishCheckIn(scan.scanToken);
    } catch (cause) {
      setNotice(
        cause instanceof LocationError && cause.kind === "denied"
          ? "Libere a localização para o site — é assim que confirmamos que você está na quadra."
          : (cause as Error).message,
      );
      setFlow({ kind: "none" });
    } finally {
      setBusy(false);
    }
  }

  async function finishCheckIn(scanToken: string) {
    try {
      const wasPlaying = playingHere;
      await checkIn(scanToken);
      calledFor.current = null;
      if (wasPlaying) {
        setFlow({ kind: "none" });
        setNotice("Check-in feito. Bom jogo!");
      } else {
        setFlow({ kind: "started" });
        later(() => setFlow({ kind: "none" }), 2600);
      }
      await refresh();
    } catch (cause) {
      setNotice((cause as Error).message);
      setFlow({ kind: "none" });
    }
  }

  async function onJoined(outcome: JoinOutcome) {
    if (outcome !== "opened") {
      setFlow({ kind: "none" });
      await refresh();
      setNotice(
        outcome === "joined"
          ? "Você entrou no grupo."
          : "Pedido enviado. Quando quem abriu a vaga aceitar, você entra no grupo — se estiver em outra fila, só sai dela nessa hora.",
      );
      return;
    }

    // A primeira leitura pode ser uma que já estava no ar quando o join
    // saiu; nesse caso ela ainda não enxerga a entrada.
    let fresh = await refresh();
    if (!fresh?.my_entry) fresh = await refresh();

    const item = fresh?.my_entry ?? null;
    if (!item) {
      setFlow({ kind: "none" });
      return;
    }
    setFlow({ kind: "success", item });
    later(() => setFlow({ kind: "none" }), 2300);
  }

  return (
    <Marca>
      <div className="screen pg">
        <Topo
          esperando={data.my_state.state === "queued"}
          volta={{ para: `/parque/${data.park.id}`, texto: "Quadras" }}
        >
          {data.park.name}
        </Topo>

        <Placar
          data={data}
          paused={paused}
          trading={trading}
          remaining={remaining}
          changeLeft={changeLeft}
          pausedFor={data.pause ? (now - new Date(data.pause.since).getTime()) / 1000 : 0}
        />

        {notice && <p role="status" className="aviso">{notice}</p>}

        {/*
          O relógio da quadra erra de vez em quando: o grupo entrou
          antes de alguém marcar, a troca demorou. Quem administra
          corrige quanto falta — e o ajuste aparece para todo mundo,
          porque um relógio que pula sem explicação parece app quebrado.
        */}
        {isAdmin && live && match && (
          <div className="ct">
            <div className="ct-linha">
              <span className="ct-titulo">Ajustar o tempo do turno</span>
              <span>faltam {Math.max(0, Math.round(remaining / 60))} min</span>
            </div>

            <div className="bt-par">
              {[-5, -1, 1, 5].map((step) => (
                <button
                  key={step}
                  type="button"
                  className="press bt contorno"
                  disabled={busy}
                  onClick={() => void act(
                    () => setMatchTime(match.match_id, stepMatchMinutes(remaining, step)),
                    "Tempo ajustado.",
                  )}
                >
                  {step > 0 ? `+${step}` : step}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="press bt contorno"
              disabled={busy}
              onClick={() => void act(
                () => setMatchTime(match.match_id, 0),
                "Turno encerrado — a quadra entrou na troca.",
              )}
            >
              Encerrar o turno agora
            </button>

            <span className="nota">
              Encerrar aqui faz a quadra andar como no fim do tempo: 1 minuto de troca,
              o próximo entra e este grupo vai para o fim da fila.
            </span>
          </div>
        )}

        {/* O ajuste é público: quem está em quadra precisa saber por que o relógio mudou. */}
        {live && match?.time_adjusted_at && (
          <p className="nota">O tempo deste turno foi ajustado pela organização da quadra.</p>
        )}

        {/* ------------------------ fila com anfitrião ------------------------ */}
        {data.can_open_host && (
          <div className="ct">
            <span className="ct-titulo">Ninguém abriu a fila desta quadra ainda</span>
            <span className="nota">
              Você é o primeiro com o app. Conte quem está jogando e quem já espera, e a fila
              passa a andar pelo app — quem chegar depois entra pelo QR na sua tela.
            </span>
            <button type="button" className="press bt grande" onClick={() => setFlow({ kind: "host-open" })}>
              <Players size={22} />
              Começar a fila aqui
            </button>
          </div>
        )}

        {host?.is_me && (
          <HostPanel court={data} busy={busy} onAct={(action, done) => void act(action, done)} />
        )}

        {host?.can_show_invite && (
          <button type="button" className="press bt contorno" onClick={() => setFlow({ kind: "invite" })}>
            <QrIcon size={20} />
            Mostrar QR para quem chegou
          </button>
        )}

        {/* ----------------------------- ações ----------------------------- */}
        {playingHere && match && group && (
          <div className="ct escuro">
            <span className="ct-titulo">Seu grupo está em quadra</span>
            <span className="nota">
              {needsMyCheckIn
                ? hostMode
                  ? "Chegou? Toque em “Entrando na quadra” para registrar que você está jogando."
                  : "Chegou? Escaneie a quadra para registrar que você está jogando."
                : "Bom jogo! Quem chegar atrasado entra com o PIN — o tempo segue normal."}
            </span>

            {needsMyCheckIn && (
              <button type="button" className="press bt" disabled={busy} onClick={() => void startCheckIn()}>
                {hostMode ? <Pin size={20} /> : <ScanFrame size={20} />}
                {hostMode ? "Entrando na quadra" : "Fazer meu check-in"}
              </button>
            )}

            <GroupPanel group={group} busy={busy} onDecide={(id, approve) =>
              void act(() => decideJoinRequest(id, approve), approve ? "Pedido aceito." : "Pedido recusado.")} />

            <div className="bt-par">
              <button type="button" className="press bt contorno" disabled={busy} onClick={onFinish}>
                Devolver a quadra
              </button>
              <button type="button" className="press bt contorno" disabled={busy} onClick={onLeave}>
                Sair do grupo
              </button>
            </div>
          </div>
        )}

        {mine?.is_called && !trading && (
          <div className="ct escuro">
            <div className="ct-linha">
              <span>
                É a vez do seu grupo
                <span className="ct-titulo" style={{ display: "block", fontSize: 22 }}>
                  Faça check-in para jogar
                </span>
              </span>
              {/*
                Sem prazo correndo (quadra livre, ninguém atrás) o
                cartão não mostra relógio: mostrava 0:00, que parece
                vez perdida justo para quem ainda está juntando o grupo.
              */}
              <span style={{ flexShrink: 0, textAlign: "right" }}>
                {callLeft(mine) === null
                  ? <span style={{ fontSize: 20 }}>sem pressa</span>
                  : <span className="qd-tempo" role="timer">{mmss(callLeft(mine) ?? 0)}</span>}
                <span style={{ display: "block", fontSize: 14 }}>
                  {callLeft(mine) === null ? "ninguém atrás" : "de tolerância"}
                </span>
              </span>
            </div>
            <span className="nota">
              {callLeft(mine) === null
                ? "Passe o PIN para quem veio com você e faça o check-in quando o grupo estiver pronto — o tempo de jogo começa aí."
                : hostMode
                  ? "Basta um do grupo tocar no botão, já na quadra. Quem chegar depois entra com o turno rolando."
                  : "Basta um do grupo escanear. Quem chegar depois entra com o turno rolando."}
            </span>
            <button type="button" className="press bt grande" disabled={busy} onClick={() => void startCheckIn()}>
              {hostMode ? <Pin size={22} /> : <ScanFrame size={22} />}
              {hostMode ? "Entrando na quadra" : "Check-in QR / NFC e iniciar turno"}
            </button>
          </div>
        )}

        {nextUpHere && (
          <div className="ct">
            <span className="ct-titulo">Seu grupo é o próximo</span>
            <span className="nota">
              Faltam ~{Math.max(1, Math.ceil(remaining / 60))} min para acabar o turno atual.
              Depois são {Math.max(1, Math.round(court.changeover_seconds / 60))} min de troca e
              o tempo do seu grupo começa sozinho — não precisa fazer nada, só estar na quadra.
            </span>
          </div>
        )}

        {mine && group && !playingHere && (
          <div className="ct escuro">
            <span className="ct-titulo">Seu grupo é o {mine.position_label} da fila</span>
            {/*
              O grupo acabou de jogar e voltou para o fim: sem esta
              linha, ver "4º da fila" depois de sair da quadra parece
              ter perdido a vaga, e não ter ganhado a próxima vez.
            */}
            {(mine.turn_number ?? 1) > 1 && (
              <span className="nota">
                Vocês já jogaram e voltaram para o fim da fila. É assim que a quadra roda:
                ninguém sai da fila por ter jogado. Quando forem embora, é só tocar em
                {group.group_size <= 1 ? " \u201cSair da fila\u201d" : " \u201cSair do grupo\u201d"}.
              </span>
            )}
            <GroupPanel group={group} busy={busy} onDecide={(id, approve) =>
              void act(() => decideJoinRequest(id, approve), approve ? "Pedido aceito." : "Pedido recusado.")} />
            <button type="button" className="press bt contorno" disabled={busy} onClick={onLeave}>
              {group.group_size <= 1 ? "Sair da fila" : "Sair do grupo"}
            </button>
          </div>
        )}

        {request && !group && (
          <PendingRequest
            request={request}
            busy={busy}
            onCancel={() => void act(() => cancelJoinRequest(request.request_id), "Pedido cancelado.")}
          />
        )}

        {/*
          Sem conta, entrar na fila é no totem da quadra ou pelo QR
          impresso nela — e é por isso que este cartão aponta para lá em
          vez de oferecer um login que não existe mais. Quem já guardou
          uma vaga neste celular tem o caminho até ela.
        */}
        {visitor && myParty && (
          <button type="button" className="press bt grande" onClick={() => navigate("/fila")}>
            Ver a minha vaga na fila
          </button>
        )}

        {visitor && data.court_accepting && (
          <div className="ct">
            <span className="ct-titulo">Para entrar na fila</span>
            <span className="nota">
              Use o totem que fica na quadra, ou aponte a câmera para o QR Code impresso nela.
              Não precisa de cadastro: é só o seu nome e quantas pessoas vão jogar.
            </span>
          </div>
        )}

        {!visitor && hostMode && host && !group && (data.can_join || joinedElsewhere) && (
          <AskForQr hostName={host.host_name} />
        )}

        {!visitor && !group && (data.can_join || joinedElsewhere) && (
          <button
            type="button"
            className="press bt grande"
            onClick={() => setFlow({ kind: "scan", purpose: "join" })}
          >
            <ScanFrame size={22} />
            {hostMode
              ? "Escanear o QR de alguém da fila"
              : data.can_join ? "Entrar na Fila" : "Entrar no grupo de um amigo"}
          </button>
        )}

        {!visitor && !group && !data.can_join && !joinedElsewhere && !data.court_accepting && !data.can_open_host && (
          <p className="pg-vazio">Esta quadra não está aceitando fila agora.</p>
        )}

        {joinedElsewhere && (
          <div className="ct">
            <span className="ct-titulo">Você já está na fila da {data.my_state.court_name}</span>
            <span className="nota">
              Uma vaga por pessoa: para entrar no grupo de um amigo aqui, você sai de lá.
            </span>
          </div>
        )}

        {/* ------------------------------ fila ------------------------------ */}
        <div className="pg-secao">
          <h2>Fila</h2>
          <span>
            {data.queue.length === 0
              ? "vazia"
              : data.total_wait_seconds
                ? `espera total de ${espera(data.total_wait_seconds)}`
                : `${data.queue.length} na espera`}
          </span>
        </div>

        {data.queue.length === 0
          ? (
            <p className="pg-vazio">
              {hostMode && !host
                ? "A fila desta quadra ainda não começou no app."
                : "Ninguém na fila. Quem entrar agora joga em seguida."}
            </p>
          )
          : (
            <div className="pg-lista" style={{ gap: 6 }}>
              {data.queue.map((item) => (
                <QueueRow
                  key={item.entry_id}
                  item={item}
                  onRemove={isAdmin ? () => onRemoveFromQueue(item) : undefined}
                  busy={busy}
                />
              ))}
            </div>
          )}
      </div>

      <BottomNav
        parkId={data.park.id}
        courtId={court.id}
        tab="court"
        onScan={() => (mine?.is_called || needsMyCheckIn ? void startCheckIn() : setFlow({ kind: "scan", purpose: "join" }))}
      />

      {/* --------------------------- sobreposições --------------------------- */}
      {flow.kind === "scan" && (
        <ScanOverlay
          court={data}
          purpose={flow.purpose}
          onRead={(result, method) => void onRead(result, method)}
          onClose={() => setFlow({ kind: "none" })}
        />
      )}

      {flow.kind === "join" && (
        <JoinSheet
          court={data}
          scan={flow.scan}
          method={flow.method}
          onClose={() => setFlow({ kind: "none" })}
          onRescan={() => setFlow({ kind: "scan", purpose: "join" })}
          onDone={onJoined}
        />
      )}

      {flow.kind === "success" && (
        <SuccessOverlay
          stack={flow.item.stack}
          positionLabel={flow.item.position_label}
          courtName={court.name}
          eta={eta(flow.item.eta_seconds)}
        />
      )}

      {flow.kind === "started" && (
        <StartedOverlay courtName={court.name} background="var(--ink)" color="var(--ocre)" />
      )}

      {flow.kind === "call" && mine?.is_called && (
        <CallOverlay
          courtName={court.name}
          parkName={data.park.name}
          secondsLeft={callLeft(mine)}
          groupLabel={mine.group_label}
          locationCheckIn={hostMode}
          onCheckIn={() => void startCheckIn()}
          onLater={() => setFlow({ kind: "none" })}
        />
      )}

      {flow.kind === "host-open" && (
        <HostOpenSheet
          court={data}
          onClose={() => setFlow({ kind: "none" })}
          onOpened={() => {
            setFlow({ kind: "none" });
            setNotice("Fila aberta. Mostre o QR para quem chegar — e marque aqui quando os grupos sem app entrarem.");
            void refresh();
          }}
          onAlreadyOpen={(message) => {
            setFlow({ kind: "none" });
            setNotice(message);
            void refresh();
          }}
        />
      )}

      {flow.kind === "invite" && <InviteQr court={data} onClose={() => setFlow({ kind: "none" })} />}
    </Marca>
  );
}

/**
 * Segundos de tolerância que ainda restam, ou `null` quando não há
 * prazo nenhum correndo.
 *
 * A diferença importa: sem prazo é quem abriu a fila e está juntando o
 * grupo com a quadra livre e ninguém atrás. Devolver 0 aqui fazia a
 * tela anunciar "tempo esgotado" no exato momento em que a pessoa
 * abria a fila.
 */
function callLeft(item: QueueItem): number | null {
  if (!item.call_expires_at) return null;
  return Math.max(0, Math.floor((new Date(item.call_expires_at).getTime() - Date.now()) / 1000));
}

/**
 * O placar da quadra, com as palavras e as cores do totem.
 *
 * Quem olha o celular e quem olha o tablet da quadra precisam ver a
 * mesma coisa: o que FALTA de jogo, e não há quanto tempo ele começou. A
 * faixa em cima é o piso.
 */
function Placar({
  data,
  paused,
  trading,
  remaining,
  changeLeft,
  pausedFor,
}: {
  data: CourtScreen;
  paused: boolean;
  trading: boolean;
  remaining: number;
  changeLeft: number;
  pausedFor: number;
}) {
  const { court, match, handover } = data;
  const live = Boolean(match?.is_live) && !paused;
  const change = trading && !paused ? handover : null;
  const mine = Boolean(change?.is_mine);
  const free = !live && !paused && !change;
  const ending = live && remaining <= court.warn_seconds;

  const state = paused
    ? `Pausada · ${data.pause?.label ?? ""}`
    : change
      ? mine ? "É a vez do seu grupo, podem entrar" : "Trocando de jogo"
      : live
        ? ending ? "Acabando" : "Em jogo, faltam"
        : null;

  const players = live ? match?.players ?? [] : [];
  const clock = mmss(paused ? pausedFor : change ? changeLeft : remaining);

  return (
    <section
      className={["pl", free ? "is-livre" : "",
        free && !data.court_accepting ? "is-fora" : "", mine ? "is-vez" : "", paused ? "is-pausada" : ""]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="pl-piso" style={{ background: PISO_COLOR[court.surface] }} />
      <div className="pl-corpo">
        <div className="ct-linha">
          <h1>{court.name}</h1>
          <Piso cor={PISO_COLOR[court.surface]}>{court.surface_label}</Piso>
        </div>

        {state && (
          <p className="pl-estado">
            {paused && (
              <svg className="pl-pausa" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 3h5v18H5zM14 3h5v18h-5z" />
              </svg>
            )}
            {state}
          </p>
        )}

        {free
          ? <span className="pl-tempo palavra">{data.court_accepting ? "Quadra livre" : "Quadra indisponível"}</span>
          : (
            <span
              // Uma pausa pode passar de 99 minutos, e aí o número tem 6 caracteres.
              className={clock.length > 5 ? "pl-tempo longo" : "pl-tempo"}
              role="timer"
              aria-live="off"
            >
              {clock}
            </span>
          )}

        {live && (
          <div className="pl-pista" aria-hidden="true">
            <span className="ball rally" />
          </div>
        )}

        {paused && (
          <p className="pl-frase">
            A fila está parada e volta a andar quando a quadra for liberada no totem.
          </p>
        )}
        {change && (
          <>
            <p className="pl-frase">
              {mine ? "Seu turno começa sozinho" : `Entra: ${change.label ?? "o próximo da fila"}`}
            </p>
            <p className="nota">
              {mine
                ? "O grupo anterior está saindo. Quando zerar, o tempo de quadra começa — você não precisa fazer nada."
                : "Quando zerar, o tempo de quadra do próximo grupo começa a contar."}
            </p>
          </>
        )}
        {free && data.court_accepting && <p>Ninguém em quadra agora.</p>}

        {live && (
          <>
            {players.length > 0
              ? (
                <div className="pl-grupo">
                  {players.map((player) => (
                    <span key={player.user_id}>
                      <b className={player.checked_in ? "chegou" : undefined}>{player.initials}</b>
                      {player.short_name}
                    </span>
                  ))}
                </div>
              )
              : (
                <p className="pl-frase">
                  {match?.is_offline ? match.offline_label ?? "Grupo sem app" : data.players_line}
                </p>
              )}
            <p className="nota">
              {match?.group_label ? `${match.group_label} · ` : ""}partida de {court.slot_minutes} min
            </p>
          </>
        )}
      </div>
    </section>
  );
}

/**
 * O que só o grupo vê: o PIN para passar aos amigos, quem já está nele e
 * os pedidos esperando resposta (só o dono aceita).
 */
function GroupPanel({
  group,
  busy,
  onDecide,
}: {
  group: MyGroup;
  busy: boolean;
  onDecide: (requestId: string, approve: boolean) => void;
}) {
  return (
    <>
      <div className="ct-linha risco">
        <span className="nota">
          <span className="ct-titulo" style={{ display: "block" }}>PIN do grupo</span>
          Passe para quem vai jogar com você. Com ele, entra direto — mesmo com o turno rolando.
        </span>
        <span className="pin" aria-label={`PIN ${group.pin.split("").join(" ")}`}>{group.pin}</span>
      </div>

      <span>{group.players.map((player) => player.short_name).join(" · ")}</span>

      {group.pending_requests.map((request) => (
        <div key={request.request_id} className="risco" style={{ display: "grid", gap: 10 }}>
          <span>{request.full_name ?? request.short_name} quer entrar no grupo</span>
          {group.is_owner
            ? (
              <span className="bt-par">
                <button
                  type="button"
                  className="press bt contorno"
                  disabled={busy}
                  onClick={() => onDecide(request.request_id, false)}
                >
                  Recusar
                </button>
                <button
                  type="button"
                  className="press bt"
                  disabled={busy}
                  onClick={() => onDecide(request.request_id, true)}
                >
                  Aceitar
                </button>
              </span>
            )
            : <span className="nota">Quem abriu a vaga decide</span>}
        </div>
      ))}
    </>
  );
}

function PendingRequest({
  request,
  busy,
  onCancel,
}: {
  request: MyJoinRequest;
  busy: boolean;
  onCancel: () => void;
}) {
  return (
    <div className="ct">
      <span className="ct-titulo">Pedido enviado</span>
      <span className="nota">
        Esperando {request.owner_name ?? "quem abriu a vaga"} aceitar você no grupo.
      </span>
      <button type="button" className="press bt contorno" disabled={busy} onClick={onCancel}>
        Cancelar
      </button>
    </div>
  );
}

function QueueRow({
  item,
  onRemove,
  busy,
}: {
  item: QueueItem;
  /** Só para quem administra: tirar da fila quem foi embora sem avisar. */
  onRemove?: () => void;
  busy?: boolean;
}) {
  const players = item.is_offline
    ? "Sem o app no celular"
    : item.players.map((player) => player.full_name ?? player.short_name).join(" · ");
  const label = item.is_offline ? "sem app" : item.group_label;
  // Com a quadra pausada o banco não promete horário a ninguém.
  const seconds = item.eta_seconds as number | null;
  const when = item.is_called
    ? "agora"
    : seconds === null
      ? "depois da pausa"
      : seconds <= 0 ? "agora" : `em ${espera(seconds)}`;

  return (
    <div className={item.is_mine ? "fl minha" : "fl"}>
      <span className="fl-pos">{item.position_label}</span>

      <span className="fl-quem">
        <span className="fl-nome">{item.team_label ?? "Grupo"}</span>
        {players && players !== item.team_label && <span>{players}</span>}
        <span>{[label, when, item.is_mine ? "você" : ""].filter(Boolean).join(" · ")}</span>
      </span>

      <RacketStack
        rackets={item.stack}
        more={item.stack_more}
        face="var(--neqst-verde-escuro)"
        highlightLast={item.is_mine}
      />

      {onRemove && (
        <button
          type="button"
          className="press fl-tira"
          disabled={busy}
          onClick={onRemove}
          aria-label={`Remover ${item.team_label ?? "este grupo"} da fila`}
          title="Remover da fila"
        >
          ×
        </button>
      )}
    </div>
  );
}

export type { CourtScreen };
