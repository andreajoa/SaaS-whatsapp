/**
 * atenza-relogio — o relógio da Atenza na Cloudflare (plano grátis).
 *
 * Um Durable Object com alarme a cada minuto faz o papel do contêiner
 * `scheduler` (docker/scheduler/entrypoint.sh) sem servidor próprio:
 *   1. chama /api/v1/cron/agent-worker?ligar=1 — mantém o agent-worker vivo
 *      dentro do app (sobe de novo em ≤1 min depois de deploy/restart);
 *   2. chama as rotas de cron do app na cadência do crontab do scheduler.
 *
 * A lista de crons é LIDA do mesmo formato do entrypoint.sh (CRONS abaixo é
 * cópia literal; tests/unit/relogio-cloudflare-bate-com-scheduler.test.ts
 * reprova se as duas divergirem). Horários em UTC, como o scheduler (TZ=UTC).
 *
 * Variáveis (secrets do Worker, nunca no repo):
 *   APP_ORIGIN   ex.: https://www.atenza.online
 *   CRON_SECRET  = INTERNAL_CRON_SECRET (ou INTERNAL_SECRET) do app
 *
 * Rotas do próprio relógio (Bearer CRON_SECRET):
 *   POST /iniciar  liga o alarme (uma vez depois do 1º deploy; idempotente)
 *   GET  /estado   último ciclo: status HTTP de cada rota, duração, erros
 */

export const CRONS = `
* * * * *|25|api/v1/cron/agent-dispatcher
* * * * *|25|api/v1/cron/agent-worker
* * * * *|25|api/v1/cron/followup-flow-worker
* * * * *|45|api/v1/cron/event-log-drain
* * * * *|25|api/v1/cron/routing-worker
* * * * *|25|api/v1/cron/recover-stuck-messages
*/5 * * * *|25|api/v1/cron/storage-redaction?limit=50
*/5 * * * *|25|api/v1/cron/snooze-watcher
*/5 * * * *|25|api/v1/cron/attendant-heartbeat
*/5 * * * *|60|api/v1/cron/webhook-log-retention
*/5 * * * *|45|api/v1/cron/channel-health
*/10 * * * *|60|api/v1/cron/contact-avatars
*/10 * * * *|60|api/v1/cron/agenda-google-refresh
*/15 * * * *|90|api/v1/cron/agenda-google-sync
*/5 * * * *|60|api/v1/cron/agenda-google-push
*/5 * * * *|45|api/v1/cron/agenda-reminder
*/5 * * * *|90|api/v1/cron/resumo-do-atendimento
*/15 * * * *|90|api/v1/cron/ligacoes-ia
*/15 * * * *|60|api/v1/cron/risk-watcher
*/30 * * * *|60|api/v1/cron/contact-phones
17 * * * *|60|api/v1/cron/contact-proposals-watcher
37 * * * *|120|api/v1/cron/marketing-sequencia
47 * * * *|90|api/v1/cron/checkout-abandonado
0 12 * * *|60|api/v1/cron/lgpd-sla-watcher
30 3 * * *|120|api/v1/cron/kb-conversations-batch
15 4 * * *|60|api/v1/cron/sync-model-catalog
40 4 * * *|120|api/v1/cron/data-retention
50 4 * * *|120|api/v1/cron/liberar-numeros-sem-acesso
`;

/** Campo de cron: "*", "*\/n", "n" ou "a,b,c". */
function casa(campo, valor) {
  if (campo === "*") return true;
  if (campo.startsWith("*/")) return valor % Number(campo.slice(2)) === 0;
  return campo.split(",").some((p) => Number(p) === valor);
}

export function devidos(data) {
  const min = data.getUTCMinutes();
  const hora = data.getUTCHours();
  const dia = data.getUTCDate();
  const mes = data.getUTCMonth() + 1;
  const semana = data.getUTCDay();
  const saida = [];
  for (const linha of CRONS.split("\n")) {
    const l = linha.trim();
    if (!l || l.startsWith("#")) continue;
    const [quando, timeout, rota] = l.split("|");
    const [m, h, d, mo, w] = quando.trim().split(/\s+/);
    if (casa(m, min) && casa(h, hora) && casa(d, dia) && casa(mo, mes) && casa(w, semana)) {
      saida.push({ rota: rota.trim(), timeoutMs: Number(timeout) * 1000 });
    }
  }
  return saida;
}

function autorizado(req, env) {
  const auth = req.headers.get("authorization") || "";
  return Boolean(env.CRON_SECRET) && auth === `Bearer ${env.CRON_SECRET}`;
}

const PROXIMO_MINUTO = () => Math.floor(Date.now() / 60_000) * 60_000 + 60_000 + 2_000;

export class Relogio {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/iniciar") {
      const atual = await this.ctx.storage.getAlarm();
      if (!atual) await this.ctx.storage.setAlarm(Date.now() + 1_000);
      return Response.json({ ok: true, alarme: atual ?? "ligado agora" });
    }
    if (url.pathname === "/estado") {
      const ultimo = (await this.ctx.storage.get("ultimo")) ?? null;
      const alarme = await this.ctx.storage.getAlarm();
      const falhas = (await this.ctx.storage.get("falhas")) ?? [];
      return Response.json({ alarme: alarme ? new Date(alarme).toISOString() : null, ultimo, falhas });
    }
    return new Response("not found", { status: 404 });
  }

  async alarm() {
    // Agenda o próximo ANTES de trabalhar: rota lenta nunca atrasa o relógio,
    // e exceção aqui embaixo não quebra a corrente.
    await this.ctx.storage.setAlarm(PROXIMO_MINUTO());
    const agora = new Date();
    const lista = devidos(agora);
    const origem = (this.env.APP_ORIGIN || "").replace(/\/+$/, "");
    const inicio = Date.now();
    const resultados = await Promise.all(
      lista.map(async ({ rota, timeoutMs }) => {
        const t0 = Date.now();
        try {
          const ehWorker = rota === "api/v1/cron/agent-worker";
          const r = await fetch(`${origem}/${rota}${ehWorker ? "?ligar=1" : ""}`, {
            method: "GET",
            headers: { authorization: `Bearer ${this.env.CRON_SECRET}`, "user-agent": "atenza-relogio" },
            signal: AbortSignal.timeout(timeoutMs),
          });
          let corpo = null;
          if (ehWorker) {
            corpo = await r.json().catch(() => null);
          } else {
            await r.body?.cancel();
          }
          return { rota, status: r.status, ms: Date.now() - t0, ...(corpo ? { worker: corpo.data ?? corpo } : {}) };
        } catch (err) {
          return { rota, status: 0, ms: Date.now() - t0, erro: String(err && err.message || err).slice(0, 200) };
        }
      }),
    );
    const ruins = resultados.filter((r) => r.status < 200 || r.status >= 300);
    await this.ctx.storage.put("ultimo", {
      em: agora.toISOString(),
      ms: Date.now() - inicio,
      chamadas: resultados.length,
      ruins: ruins.length,
      resultados,
    });
    if (ruins.length) {
      const falhas = (await this.ctx.storage.get("falhas")) ?? [];
      falhas.unshift({ em: agora.toISOString(), ruins: ruins.map(({ rota, status, erro }) => ({ rota, status, erro })) });
      await this.ctx.storage.put("falhas", falhas.slice(0, 30));
    }
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/") return new Response("atenza-relogio ok\n");
    if (!autorizado(req, env)) return new Response("forbidden", { status: 403 });
    const stub = env.RELOGIO.get(env.RELOGIO.idFromName("principal"));
    return stub.fetch(req);
  },
};
