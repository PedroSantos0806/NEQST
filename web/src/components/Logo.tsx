import logo from "../../../marca/logo/svg/logo-verde-e-limao.svg";
import logoNaFila from "../../../marca/logo/svg/logo-verde-e-laranja.svg";
import simbolo from "../../../marca/logo/svg/simbolo-verde-e-limao.svg";
import simboloNaFila from "../../../marca/logo/svg/simbolo-verde-e-laranja.svg";

/**
 * O logo dentro do app. A regra de qual usar está em marca/README.md:
 * completo onde ele está sozinho, símbolo ao lado de outro texto, e
 * nenhum dos dois em tela com seta de voltar.
 *
 * `naFila` deixa a bolinha laranja: a pessoa está esperando a vez.
 */
export function Logo({ so = "completo", naFila = false, className }: {
  so?: "completo" | "simbolo";
  naFila?: boolean;
  className?: string;
}) {
  const arquivo = so === "simbolo"
    ? (naFila ? simboloNaFila : simbolo)
    : (naFila ? logoNaFila : logo);
  return <img src={arquivo} alt="Neqst" className={className} />;
}
