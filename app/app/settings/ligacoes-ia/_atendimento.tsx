"use client";

/**
 * Com a linha ativa, o cliente decide QUEM ATENDE e, quando precisar, um
 * ATENDIMENTO ESPECIAL por período.
 *
 *  - Desvio (o número que ele já tem): três modos que se excluem — toca no
 *    celular primeiro, a IA atende tudo, ou desligado. Cada um com o código
 *    pronto para discar e o motivo de usar. O Atenza não enxerga o celular dele:
 *    o modo marcado aqui é o que ele confirmou ter discado.
 *  - Só o número novo: não há código; o motor faz o celular tocar primeiro
 *    (15 ou 20 s) ou a IA atende tudo.
 *  - Atendimento especial: um recado com início e término. Enquanto vale, o
 *    atendimento normal fica pausado; no término volta sozinho.
 */
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import { copyToClipboard } from "@/lib/clipboard";
import {
  MODOS_DO_DESVIO,
  SEGUNDOS_DE_TOQUE,
  linkDoDiscador,
  passosParaOModo,
  type AtendimentoEspecial,
  type ModoDoTelefone,
  type SegundosDeToque,
  type SituacaoDoEspecial,
  type UsoDaLinha,
} from "@/lib/ligacoes-ia/modos";

export interface ConfigDaLinha {
  numero: string;
  uso: UsoDaLinha;
  modo: ModoDoTelefone | null;
  segundos: SegundosDeToque;
  celular: string | null;
  especial: AtendimentoEspecial | null;
  situacaoDoEspecial: SituacaoDoEspecial | null;
}

async function salvar(corpo: Record<string, unknown>): Promise<{ ok: boolean; erro?: string }> {
  const res = await fetch("/api/v1/settings/ligacoes-ia", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(corpo),
  });
  if (res.ok) return { ok: true };
  const j = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  return { ok: false, erro: j.error?.message };
}

export function QuemAtende({ config, aoMudar }: { config: ConfigDaLinha; aoMudar: () => Promise<void> }) {
  const t = useT();
  const [salvando, setSalvando] = useState(false);

  async function mudarUso(uso: UsoDaLinha): Promise<void> {
    if (uso === config.uso) return;
    setSalvando(true);
    const r = await salvar({ uso, modo: uso === "so_numero" ? "ia_atende_tudo" : null });
    setSalvando(false);
    if (!r.ok) {
      toast.error(r.erro ?? t("Não deu certo. Tente de novo."));
      return;
    }
    await aoMudar();
  }

  return (
    <Card className="space-y-4 p-5" data-testid="ligacoes-quem-atende">
      <h2 className="text-base font-semibold">{t("Quem atende as ligações")}</h2>
      <div className="space-y-2">
        <p className="text-sm font-medium">{t("Como você usa este número?")}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={config.uso === "desvio" ? "default" : "outline"}
            disabled={salvando}
            onClick={() => void mudarUso("desvio")}
            data-testid="ligacoes-uso-desvio"
          >
            {t("Desvio o número que eu já tenho")}
          </Button>
          <Button
            type="button"
            variant={config.uso === "so_numero" ? "default" : "outline"}
            disabled={salvando}
            onClick={() => void mudarUso("so_numero")}
            data-testid="ligacoes-uso-so-numero"
          >
            {t("Uso só este número novo")}
          </Button>
        </div>
      </div>
      {config.uso === "desvio" ? <ModosDoDesvio config={config} aoMudar={aoMudar} /> : <ModosDoNumeroNovo config={config} aoMudar={aoMudar} />}
    </Card>
  );
}

function ModosDoDesvio({ config, aoMudar }: { config: ConfigDaLinha; aoMudar: () => Promise<void> }) {
  const t = useT();
  const [escolhido, setEscolhido] = useState<ModoDoTelefone | null>(null);
  const [segundos, setSegundos] = useState<SegundosDeToque>(config.segundos);
  const [salvando, setSalvando] = useState(false);

  async function copiar(texto: string): Promise<void> {
    if (await copyToClipboard(texto)) toast.success(t("Copiado."));
    else toast.error(t("Não consegui copiar. Selecione e copie à mão."));
  }

  async function confirmar(modo: ModoDoTelefone): Promise<void> {
    setSalvando(true);
    const r = await salvar({ modo, segundos });
    setSalvando(false);
    if (!r.ok) {
      toast.error(r.erro ?? t("Não deu certo. Tente de novo."));
      return;
    }
    toast.success(t("Pronto, anotado."));
    setEscolhido(null);
    await aoMudar();
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {t("Só um modo vale por vez: ao ativar um, o outro deixa de valer. Toque em “Ativar”, disque o código no celular da empresa e depois confirme aqui.")}
      </p>
      {MODOS_DO_DESVIO.map((m) => {
        const ativo = config.modo === m.id;
        const abrindo = escolhido === m.id;
        const passos = passosParaOModo(config.numero, m.id, config.modo, segundos);
        return (
          <div
            key={m.id}
            className={`rounded-md border p-4 ${ativo ? "border-emerald-500/60 bg-emerald-50/40 dark:bg-emerald-900/10" : ""}`}
            data-testid={`ligacoes-modo-${m.id}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-[14rem] flex-1 space-y-1">
                <p className="text-sm font-medium">
                  {t(m.titulo)}
                  {ativo ? <span className="ml-2 rounded-md bg-emerald-600 px-2 py-0.5 text-xs text-white">{t("Ativado")}</span> : null}
                </p>
                <p className="text-xs text-muted-foreground">{t(m.porque)}</p>
              </div>
              {!abrindo ? (
                <Button size="sm" variant={ativo ? "outline" : "default"} onClick={() => setEscolhido(m.id)} data-testid={`ligacoes-ativar-${m.id}`}>
                  {ativo ? t("Ver o código") : t("Ativar")}
                </Button>
              ) : null}
            </div>
            {abrindo ? (
              <div className="mt-3 space-y-3 border-t pt-3">
                {m.id === "toca_primeiro" ? (
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span>{t("Tocar por")}</span>
                    {SEGUNDOS_DE_TOQUE.map((s) => (
                      <Button key={s} size="sm" type="button" variant={segundos === s ? "default" : "outline"} onClick={() => setSegundos(s)}>
                        {s === 15 ? t("15 segundos (uns 3 toques)") : t("20 segundos (uns 4 toques)")}
                      </Button>
                    ))}
                  </div>
                ) : null}
                <ol className="space-y-2 text-sm">
                  {passos.map((codigo, i) => (
                    <li key={codigo} className="flex flex-wrap items-center gap-2">
                      {passos.length > 1 ? <span className="text-muted-foreground">{i + 1}.</span> : null}
                      <code className="rounded-md bg-muted px-2 py-1">{codigo}</code>
                      <Button size="sm" variant="outline" asChild>
                        <a href={linkDoDiscador(codigo)}>{t("Abrir o discador")}</a>
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => void copiar(codigo)}>
                        {t("Copiar")}
                      </Button>
                    </li>
                  ))}
                </ol>
                <p className="text-xs text-muted-foreground">
                  {passos.length > 1
                    ? t("Disque os códigos na ordem, um de cada vez, e aperte ligar em cada um. A operadora mostra uma mensagem confirmando.")
                    : t("Disque o código e aperte ligar. A operadora mostra uma mensagem confirmando.")}{" "}
                  {t("No iPhone, copie e cole no discador.")}
                </p>
                {m.id === "toca_primeiro" ? (
                  <p className="text-xs text-muted-foreground">
                    {t("Algumas operadoras não aceitam escolher o tempo e usam o delas (cerca de 30 segundos). O desvio funciona do mesmo jeito.")}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" disabled={salvando} onClick={() => void confirmar(m.id)} data-testid={`ligacoes-confirmar-${m.id}`}>
                    {salvando ? t("Salvando…") : t("Pronto, já disquei")}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEscolhido(null)}>
                    {t("Voltar")}
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">{t("Outras situações (opcional)")}</summary>
        <div className="mt-2 space-y-1 text-xs text-muted-foreground">
          <p>
            {t("Quando a linha estiver ocupada:")} <code>{`**67*${config.numero.replace(/\D/g, "").replace(/^55/, "")}#`}</code>
          </p>
          <p>
            {t("Quando o celular estiver desligado ou sem sinal:")} <code>{`**62*${config.numero.replace(/\D/g, "").replace(/^55/, "")}#`}</code>
          </p>
          <p>{t("Telefone fixo: ligue para a sua operadora e peça “desvio de chamadas” para o número acima.")}</p>
        </div>
      </details>
    </div>
  );
}

function ModosDoNumeroNovo({ config, aoMudar }: { config: ConfigDaLinha; aoMudar: () => Promise<void> }) {
  const t = useT();
  const [modo, setModo] = useState<ModoDoTelefone>(config.modo === "toca_primeiro" ? "toca_primeiro" : "ia_atende_tudo");
  const [celular, setCelular] = useState(config.celular ?? "");
  const [segundos, setSegundos] = useState<SegundosDeToque>(config.segundos);
  const [salvando, setSalvando] = useState(false);

  async function guardar(): Promise<void> {
    setSalvando(true);
    const r = await salvar(modo === "toca_primeiro" ? { modo, celular, segundos } : { modo });
    setSalvando(false);
    if (!r.ok) {
      toast.error(r.erro ?? t("Não deu certo. Tente de novo."));
      return;
    }
    toast.success(t("Salvo. Já vale para a próxima ligação."));
    await aoMudar();
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {t("Sem código nenhum: as ligações para este número chegam primeiro aqui, e você escolhe o que acontece.")}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant={modo === "toca_primeiro" ? "default" : "outline"} onClick={() => setModo("toca_primeiro")} data-testid="ligacoes-novo-toca">
          {t("Toca no meu celular primeiro")}
        </Button>
        <Button type="button" variant={modo === "ia_atende_tudo" ? "default" : "outline"} onClick={() => setModo("ia_atende_tudo")} data-testid="ligacoes-novo-ia">
          {t("A IA atende todas as ligações")}
        </Button>
      </div>
      {modo === "toca_primeiro" ? (
        <div className="space-y-3">
          <div className="max-w-xs space-y-1">
            <Label htmlFor="ligacoes-celular">{t("Seu celular")}</Label>
            <Input id="ligacoes-celular" type="tel" placeholder="(11) 99999-8888" value={celular} onChange={(e) => setCelular(e.target.value)} data-testid="ligacoes-celular" />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span>{t("Tocar por")}</span>
            {SEGUNDOS_DE_TOQUE.map((s) => (
              <Button key={s} size="sm" type="button" variant={segundos === s ? "default" : "outline"} onClick={() => setSegundos(s)}>
                {s === 15 ? t("15 segundos (uns 3 toques)") : t("20 segundos (uns 4 toques)")}
              </Button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {t("Seu celular toca com a ligação de quem ligou. Se você não atender nesse tempo, a IA atende, anota tudo e manda o resumo. Dica: se a caixa postal do seu celular atender antes, a ligação fica nela — desligue a caixa postal na operadora.")}
          </p>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">{t("Seu celular não toca: a IA atende todas as ligações deste número e manda o resumo.")}</p>
      )}
      <Button disabled={salvando} onClick={() => void guardar()} data-testid="ligacoes-novo-salvar">
        {salvando ? t("Salvando…") : t("Salvar")}
      </Button>
    </div>
  );
}

/** "2026-12-20T03:00:00.000Z" → valor de <input type="datetime-local"> no fuso do navegador. */
function paraCampo(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function quando(iso: string, tag: string): string {
  return new Date(iso).toLocaleString(tag, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function AtendimentoEspecialCard({ config, aoMudar }: { config: ConfigDaLinha; aoMudar: () => Promise<void> }) {
  const t = useT();
  const tag = useTagDeIdioma();
  const existente = config.especial;
  const [editando, setEditando] = useState(false);
  const [recado, setRecado] = useState(existente?.recado ?? "");
  const [inicio, setInicio] = useState(paraCampo(existente?.inicio ?? new Date().toISOString()));
  const [fim, setFim] = useState(paraCampo(existente?.fim ?? null));
  const [salvando, setSalvando] = useState(false);

  async function ativar(): Promise<void> {
    if (!recado.trim()) {
      toast.error(t("Escreva como a IA deve atender nesse período."));
      return;
    }
    if (!inicio || !fim) {
      toast.error(t("Escolha a data de início e a de término."));
      return;
    }
    setSalvando(true);
    const r = await salvar({ especial: { recado, inicio: new Date(inicio).toISOString(), fim: new Date(fim).toISOString() } });
    setSalvando(false);
    if (!r.ok) {
      toast.error(r.erro ?? t("Não deu certo. Tente de novo."));
      return;
    }
    toast.success(t("Atendimento especial salvo."));
    setEditando(false);
    await aoMudar();
  }

  async function encerrar(): Promise<void> {
    setSalvando(true);
    const r = await salvar({ encerrarEspecial: true });
    setSalvando(false);
    if (!r.ok) {
      toast.error(r.erro ?? t("Não deu certo. Tente de novo."));
      return;
    }
    toast.success(t("Encerrado. A IA voltou ao atendimento de sempre."));
    await aoMudar();
  }

  return (
    <Card className="space-y-4 p-5" data-testid="ligacoes-especial">
      <div className="space-y-1">
        <h2 className="text-base font-semibold">{t("Atendimento especial (por um período)")}</h2>
        <p className="text-sm text-muted-foreground">
          {t("Para um dia ou uma semana diferente — luto, viagem, férias, um imprevisto. A IA continua atendendo em nome da sua empresa, mas avisa quem ligar do jeito que você escrever.")}
        </p>
      </div>

      {existente && !editando ? (
        <div
          className={`space-y-2 rounded-md border p-4 text-sm ${config.situacaoDoEspecial === "ativo" ? "border-amber-500/60 bg-amber-50/50 dark:bg-amber-900/10" : ""}`}
          data-testid="ligacoes-especial-status"
        >
          <p className="font-medium">
            {config.situacaoDoEspecial === "ativo"
              ? `${t("Ativo agora, até")} ${quando(existente.fim, tag)}`
              : `${t("Agendado de")} ${quando(existente.inicio, tag)} ${t("até")} ${quando(existente.fim, tag)}`}
          </p>
          <p className="whitespace-pre-wrap text-muted-foreground">“{existente.recado}”</p>
          <p className="text-xs text-muted-foreground">
            {t("No término a IA volta sozinha ao atendimento de sempre. Você não precisa fazer nada.")}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button size="sm" variant="outline" onClick={() => setEditando(true)}>
              {t("Editar")}
            </Button>
            <Button size="sm" variant="destructive" disabled={salvando} onClick={() => void encerrar()} data-testid="ligacoes-especial-encerrar">
              {config.situacaoDoEspecial === "ativo" ? t("Encerrar agora") : t("Cancelar o agendamento")}
            </Button>
          </div>
        </div>
      ) : null}

      {!existente && !editando ? (
        <Button variant="outline" onClick={() => setEditando(true)} data-testid="ligacoes-especial-criar">
          {t("Criar um atendimento especial")}
        </Button>
      ) : null}

      {editando ? (
        <div className="space-y-4">
          <div className="rounded-md border border-amber-500/60 bg-amber-50/50 p-4 text-sm dark:bg-amber-900/10" data-testid="ligacoes-especial-aviso">
            <p className="font-medium">{t("Atenção")}</p>
            <p className="mt-1">
              {t("Ativando este atendimento, o atendimento habitual da IA fica desativado até a data de término que você escolher. No término você não precisa ativar nada: o atendimento habitual volta sozinho, assim que o atendimento especial terminar.")}
            </p>
            <p className="mt-1 text-muted-foreground">
              {config.uso === "so_numero"
                ? t("Nesse período seu celular não toca: a IA atende direto todas as ligações.")
                : t("Se nesse período você não quer que o celular toque, ative também “A IA atende todas as ligações” em Quem atende.")}
            </p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="ligacoes-especial-recado">{t("Como você quer que a IA atenda nesse período?")}</Label>
            <textarea
              id="ligacoes-especial-recado"
              className="min-h-[8rem] w-full rounded-md border bg-background p-3 text-sm"
              maxLength={2000}
              value={recado}
              onChange={(e) => setRecado(e.target.value)}
              placeholder={t("Ex.: Hoje é um dia muito triste para mim e minha família e não vou conseguir atender, por motivo de luto. Volto no dia 20. Peça para a pessoa deixar o que precisa que eu entro em contato a partir do dia 20.")}
              data-testid="ligacoes-especial-recado"
            />
            <p className="text-xs text-muted-foreground">
              {t("Escreva do seu jeito. A IA continua sendo a atendente da sua empresa: cumprimenta, passa esse recado com as palavras dela, anota nome, telefone e o que a pessoa precisa, e manda o resumo para você.")}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="ligacoes-especial-inicio">{t("Começa em")}</Label>
              <Input id="ligacoes-especial-inicio" type="datetime-local" value={inicio} onChange={(e) => setInicio(e.target.value)} data-testid="ligacoes-especial-inicio" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ligacoes-especial-fim">{t("Termina em")}</Label>
              <Input id="ligacoes-especial-fim" type="datetime-local" value={fim} onChange={(e) => setFim(e.target.value)} data-testid="ligacoes-especial-fim" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button disabled={salvando} onClick={() => void ativar()} data-testid="ligacoes-especial-ativar">
              {salvando ? t("Salvando…") : t("Ativar atendimento especial")}
            </Button>
            <Button variant="ghost" onClick={() => setEditando(false)}>
              {t("Voltar")}
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
