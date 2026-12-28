import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { profileSummary, racketPalette, updateProfile, updateRacket } from "../lib/api";
import { enablePush, isIos, isStandalone, pushSupported } from "../lib/push";
import { invalidateMe } from "../lib/me";
import { callbackUrl } from "../lib/after-login";
import { lastCourt, lastPark } from "../lib/nav";
import { completa } from "../lib/raquete";
import { BottomNav } from "../components/BottomNav";
import { MinhaRaquete } from "../components/MinhaRaquete";
import { Check, ChevronRight, Lock } from "../components/icons";
import { Marca, Topo } from "../components/Topo";
import { ErrorState, Loading } from "../components/ui";
import { authMessage } from "../lib/auth-messages";
import { MIN_PASSWORD, PASSWORD_HINT, checkPassword } from "../lib/password";
import { supabase } from "../lib/supabase";
import { useAuth } from "../hooks/useAuth";
import type { PaletteColor, ProfileSummary, Racket } from "../lib/types";

export function Profile() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const parkId = lastPark();
  // Quem chegou pelo link de "esqueci minha senha" tem uma sessão de
  // recuperação: é a única janela em que dá para definir a senha nova.
  const recovering = params.get("reset") === "1";
  const [data, setData] = useState<ProfileSummary | null>(null);
  const [palette, setPalette] = useState<PaletteColor[]>([]);
  const [racket, setRacket] = useState<Racket>(() => completa(null));
  const [name, setName] = useState("");
  const [error, setError] = useState<Error | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [pwSent, setPwSent] = useState(false);
  const [newPassword, setNewPassword] = useState("");

  async function load() {
    setError(null);
    try {
      const [summary, colors] = await Promise.all([profileSummary(), racketPalette()]);
      setData(summary);
      setPalette(colors);
      setName(summary.profile?.full_name ?? "");
      setRacket(completa(summary.profile?.racket ?? {
        frame: summary.profile?.racket_frame_color,
        grip: summary.profile?.racket_grip_color,
      }));
    } catch (cause) {
      setError(cause as Error);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (recovering) setPwOpen(true);
  }, [recovering]);

  // Cada escolha vale na hora, sem botão de salvar. O que voltar do
  // banco não é aplicado: num toque rápido, a resposta do primeiro
  // chegaria por cima do segundo.
  async function changeRacket(changes: Partial<Racket>) {
    const before = racket;
    setRacket((now) => ({ ...now, ...changes }));
    setNotice(null);
    try {
      await updateRacket(changes);
      invalidateMe();
    } catch (cause) {
      // Volta só a peça que falhou.
      setRacket((now) => ({
        ...now,
        ...Object.fromEntries(Object.keys(changes).map((k) => [k, before[k as keyof Racket]])),
      }));
      setNotice((cause as Error).message);
    }
  }

  async function saveName() {
    if (!name.trim() || name === data?.profile?.full_name) return;
    setBusy(true);
    setNotice(null);
    try {
      await updateProfile({ fullName: name });
      invalidateMe();
    } catch (cause) {
      setNotice((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function notifications() {
    setBusy(true);
    const result = await enablePush();
    setBusy(false);
    setNotice({
      subscribed: "Notificações ligadas. Avisamos quando for a sua vez.",
      denied: "Você bloqueou as notificações no navegador. Libere nas configurações do site.",
      unsupported: "Este navegador não suporta notificações.",
      "needs-install": "No iPhone, adicione o NEQST à tela de início para receber avisos.",
      "no-vapid": "As notificações ainda não estão configuradas no servidor.",
    }[result]);
  }

  async function savePassword() {
    const check = checkPassword(newPassword);
    if (!check.ok) {
      setNotice(check.message);
      return;
    }
    setBusy(true);
    const { error: cause } = await supabase.auth.updateUser({ password: newPassword });
    setBusy(false);
    setNewPassword("");
    if (cause) {
      setNotice(authMessage(cause));
      return;
    }
    setNotice("Senha atualizada. Da próxima vez, entre com ela.");
    setPwOpen(false);
    params.delete("reset");
    setParams(params, { replace: true });
  }

  async function resetPassword() {
    const email = data?.profile?.email;
    if (!email) return;
    setBusy(true);
    const { error: cause } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: callbackUrl({ reset: "1" }),
    });
    setBusy(false);
    setPwSent(!cause);
    setNotice(cause ? authMessage(cause) : "Enviamos um link de troca de senha para o seu e-mail.");
  }

  if (error) {
    return (
      <Marca>
        <ErrorState title="Não conseguimos carregar o perfil" detail={error.message} onRetry={load} />
      </Marca>
    );
  }
  if (!data) return <Marca><Loading what="Carregando perfil" /></Marca>;

  const queued = data.active_entries.length > 0;
  const { stats } = data;

  return (
    <Marca>
      <div className="pg">
        {/*
          Perfil é uma tela de topo, mas quem chega aqui sem ter passado
          por uma quadra — a conta nova, ou o admin recém-promovido — não
          tem parque na memória e a barra inferior não aparece: a volta
          tem de estar sempre aqui.
        */}
        <Topo
          esperando={queued}
          volta={parkId ? { para: `/parque/${parkId}`, texto: "Quadras" } : { para: "/", texto: "Parques" }}
        />

        <div className="pg-abre">
          <h1>{name || data.profile?.username}</h1>
          <p>@{data.profile?.username}</p>
        </div>

        <div className="numeros painel">
          <span><b>{stats.matches_played}</b>{stats.matches_played === 1 ? "Partida" : "Partidas"}</span>
          <span><b>{stats.courts_visited}</b>{stats.courts_visited === 1 ? "Quadra" : "Quadras"}</span>
          <span><b>{Math.round(stats.minutes_played / 60)}</b>Horas</span>
        </div>

        {notice && <p role="status" className="aviso">{notice}</p>}

        <MinhaRaquete racket={racket} palette={palette} onChange={(changes) => void changeRacket(changes)} />

        <h2>Conta</h2>

        <label className="campo">
          Nome
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onBlur={() => void saveName()}
          />
        </label>

        <div className="pf-linhas">
          <Row
            icon={<Lock size={20} />}
            label={recovering ? "Defina a senha nova" : "Alterar senha"}
            hint={recovering ? "Agora" : pwSent ? "Link enviado" : "Por e-mail"}
            expanded={pwOpen}
            onClick={() => setPwOpen((value) => !value)}
          />
          {pwOpen && (
            <div className="ct">
              {recovering
                ? (
                  <>
                    <p className="nota">
                      Você entrou pelo link do e-mail. Escolha a senha nova agora: o link só
                      vale uma vez.
                    </p>
                    <label className="campo">
                      Senha nova
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(event) => setNewPassword(event.target.value)}
                        autoComplete="new-password"
                        minLength={MIN_PASSWORD}
                      />
                      <span className="nota">{PASSWORD_HINT}</span>
                    </label>
                    <button type="button" className="press bt" disabled={busy} onClick={() => void savePassword()}>
                      Salvar nova senha
                    </button>
                  </>
                )
                : (
                  <>
                    <p className="nota">
                      Mandamos um link para {data.profile?.email}. Trocar a senha por lá evita que
                      alguém com o celular na mão mude a sua.
                    </p>
                    <button type="button" className="press bt" disabled={busy} onClick={() => void resetPassword()}>
                      Enviar link de troca de senha
                    </button>
                  </>
                )}
            </div>
          )}

          {data.profile?.role === "admin" && (
            <Row
              icon={<Lock size={20} />}
              label="Administração"
              hint="Quadras e pessoas"
              onClick={() => navigate("/admin")}
            />
          )}

          <Row
            icon={<Check size={20} />}
            label="Avisos da fila"
            hint={pushSupported() ? (isIos() && !isStandalone() ? "Adicione à tela de início" : "Ligar") : "Indisponível"}
            onClick={() => void notifications()}
            disabled={busy || !pushSupported()}
          />
        </div>

        <button type="button" className="press bt contorno" onClick={() => void signOut()}>
          Sair da conta
        </button>
      </div>

      {parkId && <BottomNav parkId={parkId} tab="profile" courtId={lastCourt(parkId) ?? undefined} />}
    </Marca>
  );
}

function Row({
  icon,
  label,
  hint,
  onClick,
  expanded,
  disabled,
}: {
  icon: React.ReactNode;
  label: string;
  hint: string;
  onClick: () => void;
  expanded?: boolean;
  disabled?: boolean;
}) {
  return (
    <button type="button" className="press pf-linha" onClick={onClick} disabled={disabled} aria-expanded={expanded}>
      {icon}
      {label}
      <span className="nota">{hint}</span>
      <ChevronRight size={20} />
    </button>
  );
}
