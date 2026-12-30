import { useState } from "react";
import {
  ANTIVIBRADORES,
  COR_DO_PISO,
  MODELOS,
  PINTURAS,
  PISOS,
  luminancia,
} from "../lib/raquete";
import type { PaletteColor, Racket as RacketType } from "../lib/types";
import { Quadro, Racket, RacketArt, alturaDoAntivibrador } from "./Racket";
import { Check } from "./icons";

const ABAS = ["Modelo", "Quadra", "Pintura", "Cordas", "Cabo", "Antivibrador"] as const;
type Aba = (typeof ABAS)[number];

type CorDaPeca = "frame" | "accent" | "strings" | "grip" | "damper_color";

/** A câmera vai até a peça que está sendo escolhida. */
function camera(aba: Aba, modelo: RacketType["model"]): string {
  switch (aba) {
    case "Modelo":
    case "Quadra":
      return "translate(175px, 140px) rotate(62deg) scale(.5) translate(0px, -343px)";
    case "Cabo":
      return "translate(175px, 140px) rotate(62deg) scale(1.05) translate(0px, -560px)";
    case "Antivibrador":
      return `translate(175px, 140px) rotate(62deg) scale(1.9) translate(0px, ${-alturaDoAntivibrador(modelo)}px)`;
    default:
      return "translate(165px, 150px) rotate(62deg) scale(.78) translate(0px, -190px)";
  }
}

/** Montar a raquete, peça por peça, com ela sempre à vista. */
export function MinhaRaquete({ racket, palette, onChange }: {
  racket: RacketType;
  palette: PaletteColor[];
  onChange: (changes: Partial<RacketType>) => void;
}) {
  const [aba, setAba] = useState<Aba>("Modelo");
  const fundo = COR_DO_PISO[racket.court];

  const cores = (titulo: string, peca: CorDaPeca) => (
    <Cores
      titulo={titulo}
      palette={palette}
      atual={racket[peca]}
      onPick={(color) => onChange({ [peca]: color })}
    />
  );

  function opcoes<K extends "model" | "court" | "paint" | "damper">(
    peca: K,
    lista: { valor: RacketType[K]; nome: string }[],
  ) {
    return (
      <div className={lista.length > 5 ? "mr-opcoes quatro" : "mr-opcoes"}>
        {lista.map(({ valor, nome }) => (
          <button
            key={valor}
            type="button"
            className="press mr-opcao"
            aria-pressed={racket[peca] === valor}
            onClick={() => onChange({ [peca]: valor } as Partial<RacketType>)}
          >
            {peca === "damper"
              ? <Perto racket={{ ...racket, [peca]: valor }} />
              : <Racket racket={{ ...racket, [peca]: valor }} tamanho={72} inteira={peca === "model"} />}
            {nome}
          </button>
        ))}
      </div>
    );
  }

  return (
    <section className="mr" aria-label="Sua raquete">
      <div className="pg-secao">
        <h2>Sua raquete</h2>
        <span className="nota">Salva a cada escolha</span>
      </div>

      <div className="mr-palco">
        <Quadro fundo={fundo} largura="100%" altura="100%" caixa="0 0 350 280">
          <g className="mr-camera" style={{ transform: camera(aba, racket.model) }}>
            <RacketArt racket={racket} fundo={fundo} />
          </g>
        </Quadro>
      </div>

      <div className="mr-abas">
        {ABAS.map((nome) => (
          <button
            key={nome}
            type="button"
            className="press"
            aria-pressed={aba === nome}
            onClick={() => setAba(nome)}
          >
            {nome}
          </button>
        ))}
      </div>

      <div className="ct">
        {aba === "Modelo" && opcoes("model", MODELOS)}
        {aba === "Quadra" && opcoes("court", PISOS)}
        {aba === "Pintura" && (
          <>
            {opcoes("paint", PINTURAS)}
            {cores("Cor principal", "frame")}
            {cores("Cor secundária", "accent")}
          </>
        )}
        {aba === "Cordas" && cores("Cor das cordas", "strings")}
        {aba === "Cabo" && cores("Cor do cabo", "grip")}
        {aba === "Antivibrador" && (
          <>
            {opcoes("damper", ANTIVIBRADORES)}
            {racket.damper !== "sem" && cores("Cor do antivibrador", "damper_color")}
          </>
        )}
      </div>
    </section>
  );
}

/** O antivibrador de perto: na raquete inteira ele some. */
function Perto({ racket }: { racket: RacketType }) {
  const fundo = COR_DO_PISO[racket.court];
  return (
    <Quadro fundo={fundo} largura={72} altura={72} caixa="-48 -48 96 96">
      <g transform={`translate(0 ${-alturaDoAntivibrador(racket.model)})`}>
        <RacketArt racket={racket} fundo={fundo} />
      </g>
    </Quadro>
  );
}

function Cores({ titulo, palette, atual, onPick }: {
  titulo: string;
  palette: PaletteColor[];
  atual: string;
  onPick: (color: string) => void;
}) {
  return (
    <div className="mr-cores" role="group" aria-label={titulo}>
      <span className="ct-linha">
        {titulo}
        <span className="nota">{palette.find((c) => c.color === atual)?.name}</span>
      </span>
      <div>
        {palette.map(({ color, name }) => (
          <button
            key={color}
            type="button"
            className="press"
            aria-label={name}
            aria-pressed={color === atual}
            onClick={() => onPick(color)}
            style={{ background: color, color: luminancia(color) > 0.25 ? "#0F271D" : "#FFFFFF" }}
          >
            {color === atual && <Check size={20} />}
          </button>
        ))}
      </div>
    </div>
  );
}
