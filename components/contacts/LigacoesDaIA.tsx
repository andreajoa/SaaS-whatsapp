"use client";

/**
 * "Ligações atendidas pela IA" na ficha do contato: o que a pessoa queria, o
 * próximo passo, o áudio da ligação e, num clique, a conversa inteira em texto.
 *
 * Some sozinho quando o contato nunca ligou. A leitura (e a desconfiança com o
 * JSON do banco) mora em `lib/ligacoes-ia/historico.ts`; aqui só se desenha.
 */
import { format } from "date-fns";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useLocaleDeData } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import { duracaoLegivel, enderecoDaGravacao, ligacoesDoContato, linhasDaTranscricao } from "@/lib/ligacoes-ia/historico";
import { Phone } from "@/lib/ui/icons";

/**
 * O player só baixa o áudio quando a pessoa aperta play (`preload="none"`).
 * O arquivo chega do telefone alguns segundos depois de a ligação acabar: se
 * ainda não chegou, avisa em vez de mostrar um player quebrado.
 */
function OuvirLigacao({ src }: { src: string }) {
  const t = useT();
  const [falhou, setFalhou] = useState(false);
  if (falhou) {
    return <p className="mt-2 text-muted-foreground">{t("O áudio desta ligação ainda não está disponível. Tente de novo em alguns minutos.")}</p>;
  }
  return (
    <div className="mt-2">
      <p className="mb-1 font-medium">{t("Ouvir a ligação")}</p>
      <audio controls preload="none" src={src} className="w-full" onError={() => setFalhou(true)} data-testid="audio-da-ligacao">
        <track kind="captions" />
      </audio>
    </div>
  );
}

export function LigacoesDaIA({ sourceMetadata, contactId }: { sourceMetadata: unknown; contactId?: string }) {
  const t = useT();
  const locale = useLocaleDeData();
  const ligacoes = ligacoesDoContato(sourceMetadata);
  if (ligacoes.length === 0) return null;

  return (
    <Card className="space-y-4 p-4" data-testid="ligacoes-da-ia">
      <div className="flex items-center gap-2">
        <Phone size={18} className="text-muted-foreground" aria-hidden />
        <h2 className="text-base font-semibold">{t("Ligações atendidas pela IA")}</h2>
        <span className="text-sm text-muted-foreground">({ligacoes.length})</span>
      </div>
      <ul className="space-y-3">
        {ligacoes.map((l) => {
          const falas = linhasDaTranscricao(l.transcricao);
          return (
            <li key={l.em} className="rounded-md border p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
                <span className="font-medium text-foreground">
                  {format(new Date(l.em), "dd/MM/yyyy HH:mm", { locale })}
                </span>
                <span>·</span>
                <span>{duracaoLegivel(l.duracaoS)}</span>
                {l.urgente && <Badge variant="warning">{t("Urgente")}</Badge>}
              </div>
              {l.oQueQueria && (
                <p className="mt-2">
                  <span className="font-medium">{t("O que queria:")}</span> {l.oQueQueria}
                </p>
              )}
              {l.dados.length > 0 && (
                <p className="mt-1">
                  <span className="font-medium">{t("Dados que passou:")}</span> {l.dados.join("; ")}
                </p>
              )}
              {l.proximoPasso && (
                <p className="mt-1">
                  <span className="font-medium">{t("Próximo passo:")}</span> {l.proximoPasso}
                </p>
              )}
              {l.gravacao && contactId && <OuvirLigacao src={enderecoDaGravacao(contactId, l.gravacao)} />}
              {falas.length > 0 && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-sm font-medium text-primary">
                    {t("Ver a conversa completa")}
                  </summary>
                  <div className="mt-2 space-y-1.5 rounded-md bg-muted p-3">
                    {falas.map((f, i) => (
                      <p key={i}>
                        <span className="font-medium">{f.quem === "ia" ? t("IA") : t("Cliente")}:</span> {f.texto}
                      </p>
                    ))}
                  </div>
                </details>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
