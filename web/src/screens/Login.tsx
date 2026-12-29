import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../hooks/useAuth";
import { authMessage, stripAuthParams, urlAuthError, withTimeout } from "../lib/auth-messages";
import { MIN_PASSWORD, PASSWORD_HINT, checkPassword } from "../lib/password";
import { callbackUrl, takeAfterLogin } from "../lib/after-login";
import { Marca } from "../components/Topo";
import logo from "../../../marca/logo/svg/logo-verde-e-limao.svg";
import "../login.css";

type Mode = "signin" | "signup" | "reset";

export function Login() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  // Leva junto para onde voltar: quem veio do QR de uma quadra precisa
  // cair nela depois de confirmar o e-mail, mesmo que o link abra noutro
  // navegador.
  const redirectTo = callbackUrl();

  // Quem já está logado não tem o que fazer aqui. É isto que faltava
  // quando o login "não acontecia nada": a sessão era criada e a tela
  // continuava a mesma.
  useEffect(() => {
    if (loading || !session) return;
    navigate(takeAfterLogin(), { replace: true });
  }, [loading, session, navigate]);

  // Link de e-mail que falhou volta com o motivo na própria URL — ou,
  // quando o navegador não tinha o par do código, com ?motivo=link.
  useEffect(() => {
    const failure = urlAuthError();
    if (failure) {
      setMessage({ tone: "error", text: failure });
      stripAuthParams();
      return;
    }

    if (new URLSearchParams(window.location.search).get("motivo") === "link") {
      setMessage({
        tone: "error",
        text:
          "Não deu para completar o link automaticamente neste navegador. "
          + "Se você já confirmou o cadastro, é só entrar com e-mail e senha.",
      });
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();

    // Conferido aqui, antes da viagem: o servidor recusa a senha curta
    // com a mensagem dele, em inglês, e a pessoa fica sem saber o que
    // corrigir. Só no cadastro — quem já tem conta entra com a senha
    // que tem, mesmo que não siga a regra de hoje.
    if (mode === "signup") {
      const check = checkPassword(password);
      if (!check.ok) {
        setMessage({ tone: "error", text: check.message });
        return;
      }
    }

    setBusy(true);
    setMessage(null);

    try {
      if (mode === "reset") {
        const { error } = await withTimeout(
          supabase.auth.resetPasswordForEmail(email, {
            redirectTo: callbackUrl({ reset: "1" }),
          }),
        );
        if (error) throw error;
        setMessage({ tone: "ok", text: "Enviamos um link de redefinição para o seu e-mail." });
      } else if (mode === "signup") {
        const { data, error } = await withTimeout(
          supabase.auth.signUp({
            email,
            password,
            options: { data: { full_name: name.trim() }, emailRedirectTo: redirectTo },
          }),
          25,
          "A criação da conta demorou demais. Tente entrar com e-mail e senha — "
            + "se a conta tiver sido criada, o login funciona; se não, cadastre de novo.",
        );
        if (error) throw error;

        // Com a confirmação de e-mail desligada no Supabase, o signUp já
        // devolve sessão — aí o efeito acima leva direto para o app.
        if (data.session) return;

        setMode("signin");
        setPassword("");
        setMessage({ tone: "ok", text: "Confirme o seu cadastro no e-mail." });
      } else {
        const { error } = await withTimeout(
          supabase.auth.signInWithPassword({ email, password }),
        );
        if (error) throw error;
      }
    } catch (cause) {
      setMessage({ tone: "error", text: authMessage(cause as Error) });
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (error) {
      setMessage({ tone: "error", text: authMessage(error) });
      setBusy(false);
    }
  }

  return (
    <Marca>
      <div className="pg lg">
        <img src={logo} alt="Neqst" />

        <div className="pg-abre">
          <h1>
            {mode === "signup" ? "Criar conta" : mode === "reset" ? "Recuperar acesso" : "Entrar na fila"}
          </h1>
          <p>
            {mode === "reset"
              ? "Informe o e-mail da conta e enviamos um link para criar uma senha nova."
              : "Escaneie o QR da quadra, entre na fila e acompanhe a sua vez em tempo real."}
          </p>
        </div>

        <form onSubmit={submit}>
          {mode === "signup" && (
            <label className="lg-campo">
              Nome
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                required
                minLength={2}
              />
            </label>
          )}

          <label className="lg-campo">
            E-mail
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </label>

          {mode !== "reset" && (
            <label className="lg-campo">
              Senha
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                required
                minLength={MIN_PASSWORD}
                // `inputMode` não restringe o teclado a números de propósito:
                // a senha pode ser um PIN, mas também pode ter letras.
              />
              {mode === "signup" && (
                <span className="nota">{PASSWORD_HINT}</span>
              )}
            </label>
          )}

          {message && (
            <p
              role={message.tone === "error" ? "alert" : "status"}
              className="aviso"
            >
              {message.text}
            </p>
          )}

          <button type="submit" className="press bt grande" disabled={busy}>
            {busy ? "Aguarde…" : mode === "signup" ? "Criar conta" : mode === "reset" ? "Enviar link" : "Entrar"}
          </button>
        </form>

        {mode !== "reset" && (
          <>
            <div className="lg-ou">ou</div>

            <button type="button" className="press bt contorno" onClick={google} disabled={busy}>
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.4z" />
                <path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" />
                <path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14z" />
                <path fill="#EA4335" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.8-2.8A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.3 3-4.1 5.6-4.1z" />
              </svg>
              Continuar com Google
            </button>
          </>
        )}

        <div className="lg-links">
          {mode !== "signin" && (
            <button type="button" onClick={() => { setMode("signin"); setMessage(null); }}>
              Já tenho conta
            </button>
          )}
          {mode !== "signup" && (
            <button type="button" onClick={() => { setMode("signup"); setMessage(null); }}>
              Criar uma conta
            </button>
          )}
          {mode !== "reset" && (
            <button type="button" onClick={() => { setMode("reset"); setMessage(null); }}>
              Esqueci minha senha
            </button>
          )}
        </div>
      </div>
    </Marca>
  );
}
