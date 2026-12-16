"use client";

/**
 * O PLANO DE LIGAÇÕES na tela: quanto já foi usado, quanto falta, e — quando
 * está acabando — o convite para subir de plano ou colocar saldo por Pix.
 *
 * O plano promete MINUTOS e mostra em LIGAÇÕES DE 5 MINUTOS, que é como o dono
 * pensa. Uma ligação longa nunca é cortada: ela gasta o que durou ("uma de
 * 40 min = 8 ligações"), e o contador mostra isso para ele ter controle.
 */
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import { MINUTOS_POR_LIGACAO, reais, type PlanoDeLigacao, type PlanoDeLigacaoId } from "@/lib/ligacoes-ia/modos";

export interface UsoNaTela {
  plano: PlanoDeLigacao;
  usados: number;
  restantes: number;
  porcento: number;
  ligacoesUsadas: number;
  ligacoesRestantes: number;
  saldoCentavos: number;
  ligacoesNoSaldo: number;
  faixa: "tranquilo" | "quase" | "acabou" | "sem_saldo";
  ate: string;
  ligacoesNoMes: number;
  maiorLigacaoMin: number;
  minutosDono: number;
  dividaCentavos: number;
  atendeCurto: boolean;
}

const ORDEM: PlanoDeLigacaoId[] = ["starter", "pro", "crew"];

export function TabelaDePlanos({ planos, destaque }: { planos: PlanoDeLigacao[]; destaque?: PlanoDeLigacaoId }) {
  const t = useT();
  return (
    <div className="grid gap-3 sm:grid-cols-3" data-testid="ligacoes-planos">
      {planos.map((p) => (
        <div key={p.id} className={`rounded-md border p-4 ${destaque === p.id ? "border-primary" : ""}`}>
          <p className="text-sm font-semibold">{p.nome}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight">
            {reais(p.precoMesCentavos)}
            <span className="text-sm font-normal text-muted-foreground">{t("/mês")}</span>
          </p>
          <p className="mt-2 text-sm font-medium">{t("{n} ligações de até 5 min").replace("{n}", String(p.ligacoes))}</p>
          <p className="text-xs text-muted-foreground">{t("{n} minutos por mês").replace("{n}", p.minutos.toLocaleString("pt-BR"))}</p>
        </div>
      ))}
    </div>
  );
}

export function RegrasDoPlano({ minutoExtraCentavos }: { minutoExtraCentavos: number }) {
  const t = useT();
  return (
    <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
      <li>{t("Número com o DDD da sua cidade incluso no plano.")}</li>
      <li>{t("Ninguém é cortado: cada ligação gasta os minutos que durou. Uma ligação de 40 minutos conta como 8.")}</li>
      <li>{t("Conta a ligação que a IA atende e a que você atende no celular pelo número novo.")}</li>
      <li>{t("Acabou o plano? A IA continua atendendo: suba de plano ou use saldo por Pix a {preco} o minuto.").replace("{preco}", reais(minutoExtraCentavos))}</li>
    </ul>
  );
}

export function PlanoDeLigacoes({
  uso,
  planos,
  recargas,
  aoMudar,
}: {
  uso: UsoNaTela;
  planos: PlanoDeLigacao[];
  recargas: readonly number[];
  aoMudar: () => Promise<void>;
}) {
  const t = useT();
  const tag = useTagDeIdioma();
  const [subindo, setSubindo] = useState<PlanoDeLigacaoId | null>(null);
  const [pagando, setPagando] = useState(false);
  const [valor, setValor] = useState<string>(String(recargas[1] ?? 100));
  const proximos = planos.filter((p) => ORDEM.indexOf(p.id) > ORDEM.indexOf(uso.plano.id));
  const proximo = proximos[0] ?? null;
  const fim = new Date(uso.ate).toLocaleDateString(tag, { day: "2-digit", month: "2-digit" });
  const barra = uso.faixa === "tranquilo" ? "bg-emerald-600" : uso.faixa === "quase" ? "bg-amber-500" : "bg-red-600";

  async function subir(id: PlanoDeLigacaoId): Promise<void> {
    setSubindo(id);
    const res = await fetch("/api/v1/settings/ligacoes-ia/plano", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plano: id }),
    });
    setSubindo(null);
    if (!res.ok) {
      const j = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      toast.error(j.error?.message ?? t("Não deu certo. Tente de novo."));
      return;
    }
    toast.success(t("Plano atualizado. Os minutos novos já valem neste mês."));
    await aoMudar();
  }

  async function recarregar(): Promise<void> {
    const v = Number(valor.replace(",", "."));
    setPagando(true);
    const res = await fetch("/api/v1/settings/ligacoes-ia/recarga", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reais: v }),
    });
    const j = (await res.json().catch(() => ({}))) as { data?: { url?: string }; error?: { message?: string } };
    if (!res.ok || !j.data?.url) {
      setPagando(false);
      toast.error(j.error?.message ?? t("Não deu certo. Tente de novo."));
      return;
    }
    window.location.href = j.data.url;
  }

  const ligacoesNoValor = Math.floor((Number(valor.replace(",", ".")) || 0) / (0.6 * MINUTOS_POR_LIGACAO));

  return (
    <Card className="space-y-4 p-5" data-testid="ligacoes-plano">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold">
          {t("Seu plano:")} {uso.plano.nome}
        </h2>
        <p className="text-xs text-muted-foreground">{t("Renova em {data}").replace("{data}", fim)}</p>
      </div>

      <div>
        <div className="h-3 w-full overflow-hidden rounded-md bg-muted" role="progressbar" aria-valuenow={uso.porcento} aria-valuemin={0} aria-valuemax={100}>
          <div className={`h-3 ${barra}`} style={{ width: `${Math.max(2, uso.porcento)}%` }} />
        </div>
        <p className="mt-2 text-sm font-medium" data-testid="ligacoes-contador">
          {t("Usado: {usados} de {total} min = {lig} das {ligTotal} ligações")
            .replace("{usados}", String(uso.usados))
            .replace("{total}", uso.plano.minutos.toLocaleString("pt-BR"))
            .replace("{lig}", String(uso.ligacoesUsadas))
            .replace("{ligTotal}", String(uso.plano.ligacoes))}
        </p>
        <p className="text-sm text-muted-foreground">
          {t("Restam {n} ligações de 5 min ({min} minutos).")
            .replace("{n}", String(uso.ligacoesRestantes))
            .replace("{min}", String(uso.restantes))}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("{n} ligações atendidas este mês · a mais longa durou {m} min").replace("{n}", String(uso.ligacoesNoMes)).replace("{m}", String(uso.maiorLigacaoMin))}
          {uso.minutosDono > 0 ? ` · ${t("{m} min atendidos por você no celular").replace("{m}", String(uso.minutosDono))}` : ""}
        </p>
      </div>

      {uso.faixa === "quase" ? (
        <div className="rounded-md border border-amber-500/40 bg-amber-50/50 p-4 text-sm dark:bg-amber-900/10" data-testid="ligacoes-aviso-80">
          <p className="font-medium">{t("Seu atendimento está crescendo — seus clientes estão ligando.")}</p>
          <p className="mt-1 text-muted-foreground">
            {proximo
              ? t("Para não ficar no limite, passe para o {plano}: {n} ligações por {preco}/mês. Muda na hora e você só paga a diferença dos dias que faltam.")
                  .replace("{plano}", proximo.nome)
                  .replace("{n}", String(proximo.ligacoes))
                  .replace("{preco}", reais(proximo.precoMesCentavos))
              : t("Deixe um saldo por Pix para os minutos extras e a IA segue atendendo sem parar.")}
          </p>
        </div>
      ) : null}

      {uso.faixa === "acabou" || uso.faixa === "sem_saldo" ? (
        <div className="rounded-md border border-red-500/40 bg-red-50/40 p-4 text-sm dark:bg-red-900/10" data-testid="ligacoes-aviso-100">
          <p className="font-medium">{t("As ligações do seu plano acabaram este mês.")}</p>
          <p className="mt-1 text-muted-foreground">
            {uso.faixa === "acabou"
              ? t("A IA continua atendendo usando o seu saldo.")
              : uso.atendeCurto
                ? t("Sem saldo, a IA está atendendo de forma curta: só anota nome, telefone e o que a pessoa precisa. Suba de plano ou coloque saldo e tudo volta ao normal na hora.")
                : t("A IA continua atendendo e os minutos extras ficam pendentes para a próxima recarga. Não deixe nenhum cliente sem resposta: suba de plano ou coloque saldo.")}
          </p>
        </div>
      ) : null}

      {proximos.length > 0 ? (
        <div className="space-y-2">
          <p className="text-sm font-medium">{t("Precisa de mais ligações?")}</p>
          <div className="flex flex-wrap gap-2">
            {proximos.map((p) => (
              <Button
                key={p.id}
                variant={p.id === proximo?.id ? "default" : "outline"}
                disabled={subindo !== null}
                onClick={() => void subir(p.id)}
                data-testid={`ligacoes-subir-${p.id}`}
              >
                {subindo === p.id
                  ? t("Mudando…")
                  : t("Quero o {plano} — {n} ligações por {preco}/mês")
                      .replace("{plano}", p.nome)
                      .replace("{n}", String(p.ligacoes))
                      .replace("{preco}", reais(p.precoMesCentavos))}
              </Button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="space-y-2 rounded-md bg-muted p-4" data-testid="ligacoes-saldo">
        <p className="text-sm font-medium">
          {t("Saldo para minutos extras:")} {reais(uso.saldoCentavos)}
          {uso.saldoCentavos > 0 ? ` (${t("≈ {n} ligações de 5 min").replace("{n}", String(uso.ligacoesNoSaldo))})` : ""}
        </p>
        {uso.dividaCentavos > 0 ? (
          <p className="text-sm text-red-700 dark:text-red-400">
            {t("Pendente: {valor} — sai da próxima recarga.").replace("{valor}", reais(uso.dividaCentavos))}
          </p>
        ) : null}
        <p className="text-xs text-muted-foreground">{t("Só é usado depois que as ligações do plano acabam. Cada minuto extra sai por R$ 0,60. O saldo não vence.")}</p>
        <div className="flex flex-wrap items-center gap-2">
          {recargas.map((r) => (
            <Button key={r} type="button" size="sm" variant={valor === String(r) ? "default" : "outline"} onClick={() => setValor(String(r))}>
              R$ {r}
            </Button>
          ))}
          <Input
            className="h-9 w-28"
            inputMode="decimal"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            aria-label={t("Outro valor em reais")}
          />
          <Button type="button" size="sm" disabled={pagando} onClick={() => void recarregar()} data-testid="ligacoes-pagar-pix">
            {pagando ? t("Abrindo…") : t("Pagar com Pix")}
          </Button>
        </div>
        {ligacoesNoValor > 0 ? (
          <p className="text-xs text-muted-foreground">{t("Dá para cerca de {n} ligações de 5 min.").replace("{n}", String(ligacoesNoValor))}</p>
        ) : null}
      </div>
    </Card>
  );
}
