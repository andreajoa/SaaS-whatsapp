"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import { resumoDaJornada, type HorarioDoSite as Sugestao } from "@/lib/agenda/horario-do-site";
import { CalendarCheck } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/**
 * "Achamos seu horário no site. Usar na agenda?"
 *
 * O dono colou o site, a IA leu e achou o horário de atendimento — mas a
 * agenda só oferece vaga dentro da jornada publicada. Esta faixa liga as duas
 * coisas com um clique, mostrando ANTES o horário e o trecho do site de onde
 * saiu: ler horário de texto livre erra às vezes, e quem confere é o dono.
 *
 * Some sozinha quando não há sugestão ou quando todo responsável já publicou
 * seus horários (nada é sobrescrito — ver `lib/agenda/usar-horario-do-site.ts`).
 */
const CHAVE = ["agenda", "horario-do-site"] as const;
const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

interface Resposta {
  data: { sugestao: Sugestao | null; sem_horario: number; pode_aplicar: boolean };
}

export function HorarioDoSite({ className }: { className?: string } = {}) {
  const t = useT();
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: CHAVE,
    queryFn: () => apiClient.get<Resposta>("/api/v1/agenda/horario-do-site"),
    staleTime: 60_000,
  });
  const usar = useMutation({
    mutationFn: () => apiClient.post<{ data: { aplicado: number } }>("/api/v1/agenda/horario-do-site", {}),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["agenda"] });
      void qc.invalidateQueries({ queryKey: ["team", "attendants"] });
    },
  });

  if (usar.isSuccess) {
    return (
      <div
        data-testid="horario-do-site-usado"
        role="status"
        className={cn("flex items-start gap-3 rounded-md border border-border bg-surface p-4 text-sm", className)}
      >
        <CalendarCheck size={20} aria-hidden className="mt-0.5 shrink-0 text-accent-700" />
        <p>
          {t("Pronto: a agenda já usa o horário do seu site. A IA do WhatsApp e do telefone já pode marcar horários. Para ajustar, abra Equipe → Atendimento.")}
        </p>
      </div>
    );
  }

  const r = data?.data;
  if (!r?.sugestao || r.sem_horario === 0) return null;
  const resumo = resumoDaJornada(r.sugestao.windows, DIAS.map((d) => t(d)));

  return (
    <div
      data-testid="horario-do-site"
      className={cn(
        "flex flex-col gap-3 rounded-md border border-accent-300 bg-surface p-4 text-sm sm:flex-row sm:items-start sm:justify-between",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <CalendarCheck size={20} aria-hidden className="mt-0.5 shrink-0 text-accent-700" />
        <div className="space-y-1">
          <p className="font-semibold">{t("Achamos seu horário de atendimento no site")}</p>
          <p data-testid="horario-do-site-resumo">{resumo}</p>
          {r.sugestao.trecho ? (
            <p className="text-xs text-muted-foreground">
              {t("No site:")} “{r.sugestao.trecho}”
            </p>
          ) : null}
          <p className="text-xs text-muted-foreground">
            {t("Usando este horário na agenda, a IA do WhatsApp e do telefone passa a marcar horários sozinha. Hoje ela só anota o pedido.")}
          </p>
          {usar.isError ? (
            <p role="alert" className="text-xs text-danger">
              {t("Não consegui usar o horário agora. Tente de novo em instantes.")}
            </p>
          ) : null}
        </div>
      </div>
      {r.pode_aplicar ? (
        <div className="flex shrink-0 gap-2">
          <Button data-testid="usar-horario-do-site" disabled={usar.isPending} onClick={() => usar.mutate()}>
            {usar.isPending ? t("Salvando…") : t("Usar na agenda")}
          </Button>
          <Button asChild variant="outline">
            <a href="/app/team">{t("Ajustar antes")}</a>
          </Button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground sm:max-w-48">
          {t("Peça a um gestor da conta para confirmar este horário.")}
        </p>
      )}
    </div>
  );
}
