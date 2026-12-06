# atenza-relogio (Cloudflare, plano grátis)

Durable Object com alarme de minuto em minuto. Faz duas coisas:

1. Mantém o **agent-worker** vivo dentro do app: chama
   `/api/v1/cron/agent-worker?ligar=1`. Se o worker não está rodando, a rota o
   sobe no próprio processo do Next.
2. Chama as **rotas de cron** do app na cadência de `docker/scheduler/entrypoint.sh`
   (a lista em `worker.js` é cópia literal; um teste reprova divergência).

Secrets do Worker: `APP_ORIGIN` (ex.: `https://www.atenza.online`) e
`CRON_SECRET` (= `INTERNAL_CRON_SECRET` do app).

Depois do primeiro deploy: `POST /iniciar` com `Authorization: Bearer <CRON_SECRET>`
liga o alarme (idempotente). Estado: `GET /estado` (mesmo header).

Custo no plano grátis: ~1.440 alarmes/dia e ~2.900 gravações de storage/dia,
bem abaixo de 100 mil por dia.
