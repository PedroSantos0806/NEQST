/**
 * Quem está usando o app.
 *
 * Iniciais e raquete aparecem em várias telas e
 * quase nunca mudam. Uma chamada por sessão, compartilhada — e a tela
 * de perfil invalida o cache quando o jogador salva.
 */
import { profileSummary } from "./api";
import type { ProfileSummary } from "./types";

let cache: Promise<ProfileSummary> | null = null;

export function me(): Promise<ProfileSummary> {
  if (!cache) {
    cache = profileSummary().catch((cause: Error) => {
      cache = null;
      throw cause;
    });
  }
  return cache;
}

export function invalidateMe(): void {
  cache = null;
}
