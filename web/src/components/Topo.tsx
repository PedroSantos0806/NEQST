import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useNaFila } from "../hooks/useNaFila";
import { initialsOf } from "../lib/format";
import { ChevronLeft } from "./icons";
import naFila from "../../../marca/logo/svg/simbolo-verde-e-laranja.svg";
import simbolo from "../../../marca/logo/svg/simbolo-verde-e-limao.svg";
import "../../../marca/tokens.css";
import "../marca.css";

/** A tela na identidade da marca: cores, fonte e o que abre por cima. */
export function Marca({ children }: { children: ReactNode }) {
  return <div className="marca">{children}</div>;
}

/**
 * O topo do app: o canto esquerdo é do símbolo ou da volta, nunca dos
 * dois. Com os dois, a seta saía do alinhamento do resto da tela.
 *
 * A bolinha do símbolo acompanha a pessoa: laranja enquanto espera em
 * alguma fila, limão em jogo ou fora dela. `esperando` é a resposta de
 * quem tem conta, que a própria tela já sabe.
 */
export function Topo({
  esperando = false,
  volta,
  nome,
  children,
}: {
  esperando?: boolean;
  volta?: { para: string; texto: string };
  /** Só quem tem conta tem perfil a abrir. */
  nome?: string | null;
  children?: ReactNode;
}) {
  const navigate = useNavigate();
  const vaga = useNaFila();

  return (
    <header className="topo">
      {volta
        ? (
          <button type="button" className="press topo-volta" onClick={() => navigate(volta.para)}>
            <ChevronLeft size={20} />
            {volta.texto}
          </button>
        )
        : <img src={esperando || vaga ? naFila : simbolo} alt="Neqst" />}
      <span className="topo-fim">{children}</span>
      {nome && (
        <button
          type="button"
          className="press topo-avatar"
          onClick={() => navigate("/perfil")}
          aria-label="Abrir perfil"
        >
          {initialsOf(nome)}
        </button>
      )}
    </header>
  );
}

/** O piso, sempre com a palavra ao lado da cor. */
export function Piso({ cor, children }: { cor?: string; children: ReactNode }) {
  return (
    <span className="piso">
      {cor && <i style={{ background: cor }} aria-hidden="true" />}
      {children}
    </span>
  );
}

/** Os três números de um parque. */
export function Numeros({
  quadras,
  emJogo,
  naFila: esperando,
  painel = false,
}: {
  quadras: number;
  emJogo: number;
  naFila: number;
  painel?: boolean;
}) {
  return (
    <span className={painel ? "numeros painel" : "numeros"}>
      <span><b>{quadras}</b>{quadras === 1 ? "Quadra" : "Quadras"}</span>
      <span><b>{emJogo}</b>Em jogo</span>
      <span><b>{esperando}</b>Na fila</span>
    </span>
  );
}
