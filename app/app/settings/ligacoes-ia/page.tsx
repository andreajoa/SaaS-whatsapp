import { requireAuth } from "@/lib/auth/server";
import { traduzir } from "@/lib/i18n/dicionario";
import { LigacoesComIA } from "./_client";

export const dynamic = "force-dynamic";

/** Ligações atendidas pela IA — opcional, com número em nome do próprio cliente. */
export default async function LigacoesIAPage() {
  const user = await requireAuth();
  const t = (texto: string) => traduzir(texto, user.idioma);
  return (
    <div className="flex h-full flex-col gap-6 p-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{t("Ligações atendidas pela IA")}</h1>
        <p className="text-sm text-muted-foreground">
          {t("A mesma IA do seu WhatsApp atende o telefone da sua empresa, 24 horas, e manda o resumo de cada ligação para você.")}
        </p>
      </header>
      <LigacoesComIA />
    </div>
  );
}
