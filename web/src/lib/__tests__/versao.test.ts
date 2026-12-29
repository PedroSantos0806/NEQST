import { beforeEach, describe, expect, it } from "vitest";
import { podeRecarregar, podeTentar, versaoDe } from "../versao";

describe("versão do app", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    sessionStorage.clear();
  });

  it("lê a versão do index.html publicado", () => {
    expect(versaoDe('<script type="module" crossorigin src="/assets/index-B3x_9-kQ.js"></script>'))
      .toBe("/assets/index-B3x_9-kQ.js");
    expect(versaoDe('<script type="module" src="/src/main.tsx"></script>')).toBeNull();
  });

  it("não recarrega por cima do que a pessoa está fazendo", () => {
    expect(podeRecarregar()).toBe(true);

    document.body.innerHTML = '<input value="">';
    expect(podeRecarregar()).toBe(true);
    document.querySelector("input")!.value = "Rita";
    expect(podeRecarregar()).toBe(false);

    document.body.innerHTML = "<input>";
    document.querySelector("input")!.focus();
    expect(podeRecarregar()).toBe(false);

    document.body.innerHTML = '<div role="dialog"></div>';
    expect(podeRecarregar()).toBe(false);
    document.body.innerHTML = "<div data-segura></div>";
    expect(podeRecarregar()).toBe(false);
  });

  it("tenta cada troca uma vez só", () => {
    expect(podeTentar("a", "b")).toBe(true);
    expect(podeTentar("a", "b")).toBe(false);
    expect(podeTentar("b", "c")).toBe(true);
  });

  it("não recarrega quando não tem onde anotar a tentativa", () => {
    const cheia = { getItem: () => null, setItem: () => { throw new Error("cheio"); } };
    expect(podeTentar("a", "b", cheia as unknown as Storage)).toBe(false);
  });
});
