/**
 * O app se atualiza sozinho.
 *
 * É uma página só: quem deixa a aba aberta, usa pela tela inicial do
 * celular ou é o tablet do totem nunca recarrega, e ficava na versão
 * velha até alguém apertar F5.
 *
 * A versão é o nome do arquivo principal, que muda a cada publicação. O
 * que está rodando fica na própria página; o que está no ar, no
 * index.html do servidor.
 */
const PRINCIPAL = /\/assets\/index-[\w-]+\.js/;
const A_CADA = 5 * 60_000;
const PARADO = 60_000;
const CHAVE = "neqst-recarregou";

export const versaoDe = (html: string): string | null => PRINCIPAL.exec(html)?.[0] ?? null;

/**
 * Recarregar agora custa alguma coisa a quem está usando? Texto digitado,
 * folha aberta e o que a tela marcou com data-segura se perderiam.
 */
export function podeRecarregar(doc: Document = document): boolean {
  // A volta do login ainda está trocando o código da URL por uma sessão.
  if (doc.location?.pathname.startsWith("/auth")) return false;
  if (doc.querySelector('[role="dialog"], [aria-modal="true"], [data-segura]')) return false;
  const campos = doc.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    "input:not([type=checkbox]):not([type=radio]), textarea",
  );
  return ![...campos].some((campo) => campo === doc.activeElement || campo.value !== "");
}

/**
 * Uma vez só para cada troca. Se a versão velha voltar mesmo depois de
 * recarregar, insistir prenderia a pessoa num pisca-pisca. Sem onde
 * anotar, não recarrega.
 */
export function podeTentar(de: string, para: string, guarda: Storage = sessionStorage): boolean {
  try {
    const troca = `${de}>${para}`;
    if (guarda.getItem(CHAVE) === troca) return false;
    guarda.setItem(CHAVE, troca);
    return true;
  } catch {
    return false;
  }
}

let atual: string | null = null;
let nova: string | null = null;
let ultimoToque = Date.now();
let ultimaBusca = 0;

async function busca(): Promise<void> {
  if (nova || Date.now() - ultimaBusca < 30_000) return;
  ultimaBusca = Date.now();
  try {
    const resposta = await fetch("/", { cache: "no-store" });
    const noAr = resposta.ok ? versaoDe(await resposta.text()) : null;
    if (noAr && noAr !== atual) nova = noAr;
  } catch {
    // Sem rede não há versão nova para buscar.
  }
}

/** Troca de tela é a hora certa: a pessoa já espera a tela mudar. */
export function atualizaSeHouver(): void {
  if (atual && nova && podeRecarregar() && podeTentar(atual, nova)) window.location.reload();
}

export function vigiaVersao(): void {
  // Em desenvolvimento o arquivo não tem hash, e quem atualiza é o Vite.
  atual = versaoDe([...document.scripts].map((s) => s.src).join(" "));
  if (!atual) return;

  // O pedaço de uma tela que esta versão ainda não tinha baixado sai do
  // ar quando outra é publicada: sem recarregar, a tela não abre.
  window.addEventListener("vite:preloadError", (evento) => {
    if (podeTentar(atual!, "pedaco")) {
      evento.preventDefault();
      window.location.reload();
    }
  });

  for (const toque of ["pointerdown", "keydown"]) {
    window.addEventListener(toque, () => { ultimoToque = Date.now(); }, { passive: true });
  }

  const voltou = () => {
    if (document.visibilityState === "visible") void busca().then(atualizaSeHouver);
  };
  document.addEventListener("visibilitychange", voltou);
  window.addEventListener("pageshow", (evento) => { if (evento.persisted) voltou(); });
  window.addEventListener("online", voltou);

  // O totem fica aberto o dia inteiro e nunca troca de tela: atualiza
  // quando ninguém toca nele há um minuto.
  setInterval(() => {
    if (document.visibilityState !== "visible") return;
    void busca().then(() => {
      if (Date.now() - ultimoToque > PARADO) atualizaSeHouver();
    });
  }, A_CADA);
}
