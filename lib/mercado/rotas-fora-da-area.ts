/**
 * Páginas de mercados que o Atenza deixou de atender (decisão de 11/12/2026):
 * EUA, Reino Unido, Europa e o inglês genérico. EUA e Reino Unido ficam com o
 * Contractor. Quem abre uma delas vai para `/fora-da-area`, e o sitemap não as
 * lista.
 */
export const ROTAS_FORA_DA_AREA =
  /^\/(?:en-us|en-gb|en|us|de|fr)(?:\/|$)|^\/es\/(?:espana|deutschland|united-states)\/?$/;

export function rotaForaDaArea(caminho: string): boolean {
  return ROTAS_FORA_DA_AREA.test(caminho);
}
