import { type ReactNode, useId } from "react";
import { COR_DO_PISO, completa, luminancia, some } from "../lib/raquete";
import type { Racket as RacketType } from "../lib/types";

const ESCURO = "#0F271D";
const AREIA = "#F6F1E6";

/**
 * As medidas estão em milímetros, com o topo da cabeça em y = 0: uma
 * raquete adulta tem 686 mm. É a proporção que faz o desenho parecer uma
 * raquete, então mude o modelo por aqui e não esticando o SVG.
 */
const MODELO = {
  classica: { a: 122, b: 158, ovo: 0.03, n: 2, aro: 15, angulo: 50, cabo: 462, pescoco: 15, cordas: [16, 19] },
  potencia: { a: 136, b: 176, ovo: 0.1, n: 2.12, aro: 21, angulo: 47, cabo: 470, pescoco: 16, cordas: [16, 19] },
  madeira: { a: 112, b: 142, ovo: 0, n: 2, aro: 20, angulo: 62, cabo: 440, pescoco: 14, cordas: [18, 20] },
} as const;

const PONTA = 686;

type Medidas = (typeof MODELO)[keyof typeof MODELO];
type Ponto = [number, number];

const f = (n: number) => n.toFixed(1);

/** Um ponto do aro. 0° à direita, 90° embaixo, 270° no topo. */
function noAro(m: Medidas, graus: number, fora = 0): Ponto {
  const t = (graus * Math.PI) / 180;
  const a = m.a + fora;
  const b = m.b + fora;
  const e = 2 / m.n;
  const curva = (v: number) => Math.sign(v) * Math.abs(v) ** e;
  const y = b * curva(Math.sin(t));
  return [a * curva(Math.cos(t)) * (1 - (m.ovo * y) / b), m.b + m.aro / 2 + y];
}

function arco(m: Medidas, de: number, ate: number, fora = 0): string {
  const passos = Math.max(8, Math.ceil(Math.abs(ate - de) / 4));
  const pontos = Array.from({ length: passos + 1 }, (_, i) => noAro(m, de + ((ate - de) * i) / passos, fora));
  return `M${pontos.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}`;
}

/** Cordas mais juntas no centro, como num encordoamento de verdade. */
function espalha(n: number, raio: number): number[] {
  return Array.from({ length: n }, (_, i) => {
    const u = (i - (n - 1) / 2) / ((n - 1) / 2 + 0.55);
    return raio * (0.86 * u + 0.14 * u ** 3);
  });
}

/** O braço direito do coração: sai tangente ao aro e fecha no cabo. */
function curvaDoBraco(m: Medidas): string {
  const [x, y] = noAro(m, m.angulo);
  const [x2, y2] = noAro(m, m.angulo + 1.15);
  const [dx, dy] = [x2 - x, y2 - y];
  const q = Math.hypot(dx, dy);
  const r = m.cabo - y;
  const fim = m.pescoco * 0.55;
  return `C${f(x + (dx / q) * r * 0.42)} ${f(y + (dy / q) * r * 0.42)} ${f(fim)} ${f(m.cabo - r * 0.45)} ${f(fim)} ${m.cabo + 8}`;
}

/** O que cada modelo tem de fixo, calculado uma vez só. */
function monta(m: Medidas, pequena: boolean) {
  const centro = m.b + m.aro / 2;
  const [verticais, horizontais] = pequena ? [6, 8] : m.cordas;
  const [px, py] = noAro(m, m.angulo);
  const curva = curvaDoBraco(m);
  return {
    centro,
    aro: `${arco(m, 0, 360)}Z`,
    dentro: `${arco(m, 0, 360, -m.aro / 2 + 1)}Z`,
    braco: arco(m, m.angulo - 24, m.angulo) + curva,
    cunha: `M${f(px)} ${f(py)}${curva}H0V${f(py)}Z`,
    cordas: [
      ...espalha(verticais, m.a).map((x) => `M${f(x)} 0V${f(2 * centro)}`),
      ...espalha(horizontais, m.b).map((y) => `M${-m.a} ${f(centro + y)}H${m.a}`),
    ].join(""),
  };
}

const prontas = new Map<string, ReturnType<typeof monta>>();
function pecas(modelo: RacketType["model"], pequena: boolean) {
  const chave = `${modelo}${pequena}`;
  let feita = prontas.get(chave);
  if (!feita) prontas.set(chave, feita = monta(MODELO[modelo], pequena));
  return feita;
}

/** Os trechos do aro na cor secundária: [de, até] em graus. */
const TRECHOS: Partial<Record<RacketType["paint"], [number, number][]>> = {
  ombros: [[205, 243], [297, 335]],
  laterais: [[-18, 24], [156, 198]],
  faixas: [196, 208, 220, 314, 326, 338].map((g) => [g, g + 6]),
  metade: [[-90, 90]],
  base: [[22, 158]],
};

/** A altura do antivibrador: a tela do perfil aproxima até aqui. */
export const alturaDoAntivibrador = (modelo: RacketType["model"]) =>
  pecas(modelo, false).centro + MODELO[modelo].b * 0.86;

function Antivibrador({ tipo, cor, y, escala, contorno }: {
  tipo: RacketType["damper"];
  cor: string;
  y: number;
  escala: number;
  contorno?: string;
}) {
  if (tipo === "sem") return null;
  return (
    <g transform={`translate(0 ${f(y)}) scale(${escala})`}>
      {contorno && (tipo === "longo"
        ? <rect x="-36" y="-7" width="72" height="14" rx="7" fill={contorno} />
        : tipo === "quadrado"
        ? <rect x="-12" y="-12" width="24" height="24" rx="6" fill={contorno} />
        : <circle r={tipo === "anel" ? 13 : 12} fill={contorno} />)}
      {tipo === "bolinha" && <circle r="9.5" fill={cor} />}
      {tipo === "anel" && <circle r="8" fill="none" stroke={cor} strokeWidth="5" />}
      {tipo === "quadrado" && <rect x="-9.5" y="-9.5" width="19" height="19" rx="4" fill={cor} />}
      {tipo === "longo" && <rect x="-34" y="-5" width="68" height="10" rx="5" fill={cor} />}
    </g>
  );
}

/** O desenho, sem fundo: entra dentro de um <svg>. */
export function RacketArt({ racket, fundo, pequena = false }: {
  racket: RacketType;
  fundo: string;
  /** Menos cordas e sem as linhas do cabo: abaixo de uns 100 px. */
  pequena?: boolean;
}) {
  const id = useId().replace(/\W/g, "");
  const m = MODELO[racket.model];
  const p = pecas(racket.model, pequena);
  const { frame, accent, grip, strings, paint } = racket;
  // Só fecha o vão entre os braços: mais largo que isso, cria um degrau.
  const pescoco = m.pescoco * 0.55;
  const contorno = luminancia(fundo) > 0.4 ? ESCURO : AREIA;
  const corda = pequena ? 7 : 2.1;
  const direito = paint === "metade" || paint === "base" ? accent : frame;
  const esquerdo = paint === "base" ? accent : frame;
  const cunha = paint === "lisa" || paint === "base" ? frame : accent;
  const noPescoco = `M0 ${m.cabo - 34}H${f(pescoco)}V${m.cabo + 10}H0Z`;
  const espelho = "scale(-1 1)";
  const pintada = paint in TRECHOS || paint === "topo";

  return (
    <g fill="none">
      <clipPath id={`d${id}`}><path d={p.dentro} /></clipPath>
      <g clipPath={`url(#d${id})`}>
        {some(strings, fundo) && <path d={p.cordas} stroke={contorno} strokeWidth={corda * 2} />}
        <path d={p.cordas} stroke={strings} strokeWidth={corda} />
      </g>

      {(some(frame, fundo) || (pintada && some(accent, fundo))) && (
        <g stroke={contorno} strokeWidth={m.aro + (pequena ? 14 : 7)}>
          <path d={p.aro} />
          <path d={p.braco} />
          <path d={p.braco} transform={espelho} />
        </g>
      )}

      {racket.model === "madeira" && (
        // Coração maciço, como nas laminadas. O recorte o deixa abaixo do aro.
        <>
          <clipPath id={`c${id}`}><rect x="-200" y={f(2 * m.b + m.aro / 2)} width="400" height="400" /></clipPath>
          <g clipPath={`url(#c${id})`} fill={cunha}>
            <path d={p.cunha} />
            <path d={p.cunha} transform={espelho} />
          </g>
        </>
      )}

      <g strokeWidth={m.aro}>
        <path d={p.braco} stroke={direito} />
        <path d={p.braco} stroke={esquerdo} transform={espelho} />
        <path d={noPescoco} fill={direito} />
        <path d={noPescoco} fill={esquerdo} transform={espelho} />
        <path d={p.aro} stroke={frame} />
        {TRECHOS[paint]?.map(([de, ate]) => <path key={de} d={arco(m, de, ate)} stroke={accent} />)}
        {paint === "topo" && <path d={arco(m, 222, 318, m.aro * 0.18)} stroke={accent} strokeWidth={m.aro * 0.66} />}
        {paint === "filete" && <path d={p.aro} stroke={accent} strokeWidth={m.aro * 0.3} />}
      </g>

      {some(grip, fundo) && (
        <path d={`M-21 ${m.cabo + 4}H21V${PONTA - 14}H-21Z`} fill={contorno} />
      )}
      <Cabo m={m} cor={grip} detalhe={accent} pequena={pequena} />
      <Antivibrador
        tipo={racket.damper}
        cor={racket.damper_color}
        y={p.centro + m.b * (pequena ? 0.8 : 0.86)}
        escala={pequena ? 2 : 1}
        contorno={some(racket.damper_color, fundo) ? contorno : undefined}
      />
    </g>
  );
}

function Cabo({ m, cor, detalhe, pequena }: { m: Medidas; cor: string; detalhe: string; pequena: boolean }) {
  const meio = 17.5;
  const voltas: string[] = [];
  for (let y = m.cabo + 22; y < PONTA - 24; y += 17) voltas.push(`M${-meio} ${y + 13}L${meio} ${y}`);

  return (
    <>
      <path d={`M${-meio} ${m.cabo + 6}H${meio}V${PONTA - 10}H${-meio}Z`} fill={cor} />
      {!pequena && (
        <path d={voltas.join("")} stroke={luminancia(cor) > 0.25 ? ESCURO : AREIA} strokeWidth="2" />
      )}
      <rect x={-meio - 1.5} y={m.cabo - 2} width={2 * meio + 3} height="13" rx="3" fill={detalhe} />
      <path
        d={`M${-meio} ${PONTA - 16}H${meio}l4.5 13q0 3 -3.5 3H${-meio - 1}q-3.5 0 -3.5 -3Z`}
        fill={detalhe}
      />
    </>
  );
}

/**
 * A raquete num quadrado, sobre o piso que o jogador escolheu: na fila e
 * nas opções do perfil. Sem conta, a neutra sobre verde escuro.
 */
export function Racket({ racket, tamanho = 48, inteira = false, className }: {
  racket: Partial<RacketType> | null;
  tamanho?: number;
  inteira?: boolean;
  className?: string;
}) {
  const dela = completa(racket);
  const fundo = racket?.frame ? COR_DO_PISO[dela.court] : ESCURO;
  return (
    <Quadro fundo={fundo} largura={tamanho} altura={tamanho} caixa="-190 -190 380 380" className={className}>
      <g transform={inteira ? "rotate(35) scale(.55) translate(0 -343)" : "rotate(35) translate(0 -170)"}>
        <RacketArt racket={dela} fundo={fundo} pequena={tamanho < 100} />
      </g>
    </Quadro>
  );
}

export function Quadro({ fundo, largura, altura, caixa, className, children }: {
  fundo: string;
  largura: number | string;
  altura: number | string;
  caixa: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <svg
      width={largura}
      height={altura}
      viewBox={caixa}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={className ? `rq ${className}` : "rq"}
      style={{ background: fundo }}
    >
      {children}
    </svg>
  );
}
