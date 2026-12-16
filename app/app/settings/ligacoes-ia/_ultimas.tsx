"use client";

/**
 * As últimas ligações que a IA atendeu — a lista que responde "quem ligou
 * hoje?" sem o dono ter de abrir contato por contato. Cada linha leva à ficha,
 * onde está a conversa completa.
 */
import Link from "next/link";
import { format } from "date-fns";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useLocaleDeData } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import { phoneForDisplay } from "@/lib/channels/phone-variants";
import { duracaoLegivel, type UltimaLigacao } from "@/lib/ligacoes-ia/historico";

export function UltimasLigacoes({ ligacoes }: { ligacoes: UltimaLigacao[] }) {
  const t = useT();
  const locale = useLocaleDeData();
  return (
    <Card className="space-y-3 p-5" data-testid="ligacoes-ultimas">
      <div>
        <h2 className="text-base font-semibold">{t("Últimas ligações")}</h2>
        <p className="text-sm text-muted-foreground">
          {t("Cada ligação vira texto: clique para ver o resumo e a conversa completa na ficha do cliente.")}
        </p>
      </div>
      {ligacoes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("Nenhuma ligação atendida ainda.")}</p>
      ) : (
        <ul className="divide-y rounded-md border">
          {ligacoes.map((l) => (
            <li key={`${l.contatoId}-${l.em}`}>
              <Link href={`/app/contacts/${l.contatoId}`} className="block p-3 text-sm hover:bg-muted">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">
                    {l.contato || (l.telefone ? phoneForDisplay(l.telefone) : t("Número oculto"))}
                  </span>
                  <span className="text-muted-foreground">
                    {format(new Date(l.em), "dd/MM HH:mm", { locale })} · {duracaoLegivel(l.duracaoS)}
                  </span>
                  {l.urgente && <Badge variant="warning">{t("Urgente")}</Badge>}
                </div>
                {l.oQueQueria && <p className="mt-1 text-muted-foreground">{l.oQueQueria}</p>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
