import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * O relógio da Cloudflare (`cloudflare/relogio/worker.js`) substitui o
 * contêiner `scheduler` quando o app roda sem ele. As duas listas de crons
 * precisam ser IGUAIS: rota nova no entrypoint e esquecida no relógio = feature
 * que nunca roda em produção, sem erro nenhum.
 */
const RAIZ = join(__dirname, "..", "..");

function bloco(arquivo: string, abre: RegExp): string[] {
  const texto = readFileSync(join(RAIZ, arquivo), "utf8");
  const corpo = texto.match(abre)?.[1] ?? "";
  return corpo
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .sort();
}

describe("relógio Cloudflare × scheduler", () => {
  const doScheduler = bloco("docker/scheduler/entrypoint.sh", /CRONS="\n([\s\S]*?)\n"/);
  const doRelogio = bloco("cloudflare/relogio/worker.js", /export const CRONS = `\n([\s\S]*?)\n`;/);

  it("enxerga as duas listas (controle positivo)", () => {
    expect(doScheduler.length).toBeGreaterThan(20);
    expect(doRelogio.length).toBeGreaterThan(20);
  });

  it("as duas listas são idênticas (cadência, timeout e rota)", () => {
    expect(doRelogio).toEqual(doScheduler);
  });
});
