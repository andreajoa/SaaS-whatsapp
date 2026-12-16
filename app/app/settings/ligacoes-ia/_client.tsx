"use client";

/**
 * LIGAÇÕES ATENDIDAS PELA IA — a tela do cliente.
 *
 * Quatro momentos, um de cada vez, sempre dizendo o que acontece depois:
 *   1. o que é e quanto custa (antes de qualquer documento);
 *   2. o cadastro — escolher o número, dados e dois arquivos;
 *   3. em análise — quanto costuma demorar e que não precisa fazer nada;
 *   4. ativa — o número e o código para desviar o telefone da empresa.
 */
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/hooks/i18n/useT";
import type { AtendimentoEspecial, ModoDoTelefone, PlanoDeLigacao, SegundosDeToque, SituacaoDoEspecial, UsoDaLinha } from "@/lib/ligacoes-ia/modos";

import { AtendimentoEspecialCard, QuemAtende } from "./_atendimento";
import { PlanoDeLigacoes, RegrasDoPlano, TabelaDePlanos, type UsoNaTela } from "./_plano";
import { UltimasLigacoes } from "./_ultimas";
import type { UltimaLigacao } from "@/lib/ligacoes-ia/historico";

interface Codigo {
  quando: string;
  ligar: string;
  desligar: string;
}

interface Estado {
  disponivel: boolean;
  preco: { numeroMes: number; minuto: number; simbolo: string };
  planos: PlanoDeLigacao[];
  minutoExtraCentavos: number;
  recargas: number[];
  plano: UsoNaTela | null;
  ultimas?: UltimaLigacao[];
  ddds: ReadonlyArray<{ ddd: string; cidade: string }>;
  linha: null | {
    status: "em_analise" | "ativa" | "recusada" | "cancelada";
    numero: string;
    numeroLegivel: string;
    motivo: string | null;
    enviadoEm: string;
    ativadaEm: string | null;
    codigos: Codigo[];
    uso?: UsoDaLinha;
    modo?: ModoDoTelefone | null;
    segundos?: SegundosDeToque;
    celular?: string | null;
    especial?: AtendimentoEspecial | null;
    situacaoDoEspecial?: SituacaoDoEspecial | null;
  };
}

const dinheiro = (v: number, simbolo: string) => `${simbolo} ${v.toFixed(2).replace(".", ",")}`;

async function lerEstado(): Promise<Estado | null> {
  const res = await fetch("/api/v1/settings/ligacoes-ia", { cache: "no-store" });
  if (!res.ok) return null;
  return ((await res.json()) as { data: Estado }).data;
}

export function LigacoesComIA() {
  const t = useT();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [carregou, setCarregou] = useState(false);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);

  async function recarregar(): Promise<void> {
    setEstado(await lerEstado());
    setCarregou(true);
  }
  useEffect(() => {
    void recarregar();
    // Voltou do pagamento da recarga: o crédito entra quando o Pix compensa.
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("recarga") === "ok") {
      toast.success(t("Recebemos seu pagamento. O saldo aparece aqui assim que o Pix compensar (costuma ser na hora)."));
      window.history.replaceState(null, "", window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!carregou) return <p className="text-sm text-muted-foreground">{t("Carregando…")}</p>;
  if (!estado) return <p className="text-sm text-muted-foreground">{t("Só o administrador da empresa pode ver esta página.")}</p>;
  if (!estado.disponivel) {
    return (
      <Card className="p-5 text-sm" data-testid="ligacoes-indisponivel">
        {t("Ligações com IA ainda não estão disponíveis nesta instalação.")}
      </Card>
    );
  }

  const linha = estado.linha;
  if (linha?.status === "ativa") return <LinhaAtiva linha={linha} estado={estado} aoCancelar={recarregar} />;
  if (linha?.status === "em_analise") return <EmAnalise linha={linha} aoCancelar={recarregar} />;

  return (
    <div className="flex flex-col gap-6">
      {linha?.status === "recusada" ? (
        <Card className="border-red-500/40 bg-red-50/40 p-5 text-sm dark:bg-red-900/10" data-testid="ligacoes-recusada">
          <p className="font-medium">{t("A operadora não aprovou o cadastro.")}</p>
          <p className="mt-1 text-muted-foreground">
            {t("Motivo informado:")} {linha.motivo ?? "-"}
          </p>
          <p className="mt-1 text-muted-foreground">
            {t("Confira os arquivos (legíveis, completos, comprovante dos últimos 90 dias) e envie de novo. Nada foi cobrado.")}
          </p>
        </Card>
      ) : null}

      <ComoFunciona estado={estado} />

      {mostrarFormulario ? (
        <Formulario estado={estado} aoEnviar={recarregar} />
      ) : (
        <div>
          <Button onClick={() => setMostrarFormulario(true)} data-testid="ligacoes-comecar">
            {t("Quero que a IA atenda minhas ligações")}
          </Button>
        </div>
      )}
    </div>
  );
}

function ComoFunciona({ estado }: { estado: Estado }) {
  const t = useT();
  return (
    <Card className="space-y-4 p-5" data-testid="ligacoes-como-funciona">
      <h2 className="text-base font-semibold">{t("Como funciona")}</h2>
      <ol className="list-decimal space-y-2 pl-5 text-sm">
        <li>{t("Você escolhe um número com o DDD da sua cidade e envia seus documentos aqui mesmo. A lei exige que o número fique no nome de quem usa.")}</li>
        <li>{t("A operadora confere os documentos. Costuma levar de 1 a 3 dias úteis — você não precisa fazer nada nesse tempo.")}</li>
        <li>{t("Aprovado, você desvia o telefone da sua empresa para esse número com um código que mostramos aqui. Seu número continua o mesmo para os clientes.")}</li>
        <li>{t("A IA atende, responde com o que está no seu site e nos seus materiais, anota o recado e manda o resumo no seu WhatsApp.")}</li>
      </ol>
      <div className="space-y-3 rounded-md bg-muted p-4 text-sm" data-testid="ligacoes-preco">
        <p className="font-medium">{t("Quanto custa")}</p>
        <TabelaDePlanos planos={estado.planos} destaque="starter" />
        <RegrasDoPlano minutoExtraCentavos={estado.minutoExtraCentavos} />
        <p className="text-muted-foreground">
          {t("Você começa no Starter e sobe quando quiser, aqui mesmo. Entra na mesma fatura do seu plano e só começa a contar quando o número for aprovado.")}
        </p>
      </div>
      <p className="text-xs text-muted-foreground">
        {t("Ligações feitas pelo aplicativo do WhatsApp não são atendidas pela IA — o WhatsApp não permite. A IA atende as ligações de telefone normais desviadas para o número novo.")}
      </p>
    </Card>
  );
}

function Formulario({ estado, aoEnviar }: { estado: Estado; aoEnviar: () => Promise<void> }) {
  const t = useT();
  const [tipo, setTipo] = useState<"empresa" | "pessoa">("empresa");
  const [ddd, setDdd] = useState("");
  const [numeros, setNumeros] = useState<Array<{ e164: string; legivel: string }>>([]);
  const [buscando, setBuscando] = useState(false);
  const [numero, setNumero] = useState("");
  const [aceito, setAceito] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function escolherDdd(novo: string): Promise<void> {
    setDdd(novo);
    setNumero("");
    setNumeros([]);
    if (!novo) return;
    setBuscando(true);
    const res = await fetch(`/api/v1/settings/ligacoes-ia/numeros?ddd=${novo}`, { cache: "no-store" });
    setBuscando(false);
    const j = (await res.json().catch(() => ({}))) as { data?: { numeros: Array<{ e164: string; legivel: string }> }; error?: { message?: string } };
    if (!res.ok) {
      toast.error(j.error?.message ? t(j.error.message) : t("Não consegui buscar os números agora. Tente de novo em alguns minutos."));
      return;
    }
    setNumeros(j.data?.numeros ?? []);
    if ((j.data?.numeros ?? []).length === 0) toast.error(t("Sem número livre neste DDD agora. Escolha outro."));
  }

  async function enviar(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    if (!numero) {
      toast.error(t("Escolha o número."));
      return;
    }
    if (!aceito) {
      toast.error(t("Confirme que você leu o preço antes de enviar."));
      return;
    }
    const form = new FormData(e.currentTarget);
    form.set("tipo", tipo);
    form.set("numero", numero);
    form.set("aceitoPreco", "sim");
    setEnviando(true);
    const res = await fetch("/api/v1/settings/ligacoes-ia", { method: "POST", body: form });
    setEnviando(false);
    const j = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    if (!res.ok) {
      toast.error(j.error?.message ?? t("Não deu certo. Confira os dados e os arquivos."));
      return;
    }
    toast.success(t("Documentos enviados! Avisamos aqui quando a operadora aprovar."));
    await aoEnviar();
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-6" data-testid="ligacoes-formulario">
      <Card className="space-y-3 p-5">
        <h2 className="text-base font-semibold">{t("1. O número no nome de quem?")}</h2>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant={tipo === "empresa" ? "default" : "outline"} onClick={() => setTipo("empresa")} data-testid="ligacoes-tipo-empresa">
            {t("Da empresa (CNPJ)")}
          </Button>
          <Button type="button" variant={tipo === "pessoa" ? "default" : "outline"} onClick={() => setTipo("pessoa")} data-testid="ligacoes-tipo-pessoa">
            {t("Meu, como pessoa (CPF)")}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          {t("Tem CNPJ (inclusive MEI)? Escolha empresa. Trabalha como autônomo, sem CNPJ? Escolha pessoa.")}
        </p>
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="text-base font-semibold">{t("2. Escolha o número")}</h2>
        <Label htmlFor="ligacoes-ddd">{t("DDD da sua cidade")}</Label>
        <select
          id="ligacoes-ddd"
          data-testid="ligacoes-ddd"
          className="h-9 rounded-md border bg-background px-3 text-sm"
          value={ddd}
          onChange={(e) => void escolherDdd(e.target.value)}
        >
          <option value="">{t("Escolha…")}</option>
          {estado.ddds.map((d) => (
            <option key={d.ddd} value={d.ddd}>
              {d.ddd} — {d.cidade}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground">
          {t("Use o mesmo DDD do telefone da empresa: assim o desvio é uma ligação local. Sua cidade não está na lista? Escolha a capital do seu estado.")}
        </p>
        {buscando ? <p className="text-sm text-muted-foreground">{t("Buscando números livres…")}</p> : null}
        {numeros.length > 0 ? (
          <div className="flex flex-wrap gap-2" data-testid="ligacoes-numeros">
            {numeros.map((n) => (
              <Button key={n.e164} type="button" variant={numero === n.e164 ? "default" : "outline"} onClick={() => setNumero(n.e164)}>
                {n.legivel}
              </Button>
            ))}
          </div>
        ) : null}
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="text-base font-semibold">{t("3. Seus dados")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo nome="nome" rotulo={t("Nome do responsável")} />
          <Campo nome="sobrenome" rotulo={t("Sobrenome")} />
          <Campo nome="empresa" rotulo={tipo === "empresa" ? t("Nome da empresa (como no CNPJ)") : t("Nome do seu negócio")} />
          <Campo nome="telefone" rotulo={t("Telefone para contato")} tipo="tel" exemplo="(11) 99999-8888" />
          {tipo === "pessoa" ? <Campo nome="cpf" rotulo="CPF" exemplo="000.000.000-00" /> : null}
        </div>
        <h3 className="pt-2 text-sm font-medium">{t("Endereço (o mesmo do comprovante)")}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo nome="cep" rotulo="CEP" exemplo="01001-000" />
          <Campo nome="rua" rotulo={t("Rua")} />
          <Campo nome="numeroEndereco" rotulo={t("Número")} />
          <Campo nome="complemento" rotulo={t("Complemento (opcional)")} obrigatorio={false} />
          <Campo nome="bairro" rotulo={t("Bairro")} />
          <Campo nome="cidade" rotulo={t("Cidade")} />
          <Campo nome="uf" rotulo={t("Estado (sigla)")} exemplo="SP" />
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="text-base font-semibold">{t("4. Dois arquivos")}</h2>
        <Arquivo
          nome={tipo === "empresa" ? "cartaoCnpj" : "documentoComFoto"}
          rotulo={tipo === "empresa" ? t("Cartão CNPJ") : t("RG ou CNH (frente e verso)")}
          ajuda={
            tipo === "empresa"
              ? t("Baixe de graça no site da Receita Federal: procure “Comprovante de Inscrição CNPJ”. Salve em PDF.")
              : t("Foto ou PDF legível, dentro da validade, mostrando nome, foto e número do documento.")
          }
        />
        <Arquivo
          nome="comprovanteEndereco"
          rotulo={t("Comprovante de endereço")}
          ajuda={t("Conta de luz, água, internet ou extrato bancário dos últimos 90 dias, com nome e endereço completos. Pode ser no nome da empresa ou do responsável.")}
        />
        <p className="text-xs text-muted-foreground">
          {t("Os arquivos vão direto para a operadora, só para registrar o número. O Atenza não guarda seus documentos.")}
        </p>
      </Card>

      <Card className="space-y-3 p-5">
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={aceito} onChange={(e) => setAceito(e.target.checked)} data-testid="ligacoes-aceito" className="mt-1" />
          <span>
            {t("Entendi o preço: plano Starter de ligações por {preco}/mês (100 ligações de até 5 min = 500 minutos, número incluso), na mesma fatura do meu plano, a partir da aprovação. Minutos além do plano só com saldo por Pix ou subindo de plano.").replace(
              "{preco}",
              dinheiro((estado.planos[0]?.precoMesCentavos ?? 0) / 100, "R$"),
            )}
          </span>
        </label>
        <div>
          <Button type="submit" disabled={enviando} data-testid="ligacoes-enviar">
            {enviando ? t("Enviando…") : t("Enviar para a operadora")}
          </Button>
        </div>
      </Card>
    </form>
  );
}

function Campo({ nome, rotulo, tipo = "text", exemplo, obrigatorio = true }: { nome: string; rotulo: string; tipo?: string; exemplo?: string; obrigatorio?: boolean }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={`ligacoes-${nome}`}>{rotulo}</Label>
      <Input id={`ligacoes-${nome}`} name={nome} type={tipo} placeholder={exemplo} required={obrigatorio} data-testid={`ligacoes-campo-${nome}`} />
    </div>
  );
}

function Arquivo({ nome, rotulo, ajuda }: { nome: string; rotulo: string; ajuda: string }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={`ligacoes-${nome}`}>{rotulo}</Label>
      <Input id={`ligacoes-${nome}`} name={nome} type="file" accept="application/pdf,image/jpeg,image/png" required data-testid={`ligacoes-arquivo-${nome}`} />
      <p className="text-xs text-muted-foreground">{ajuda}</p>
    </div>
  );
}

function BotaoCancelar({ aoCancelar, texto }: { aoCancelar: () => Promise<void>; texto: string }) {
  const t = useT();
  const [confirmando, setConfirmando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  async function cancelar(): Promise<void> {
    setCancelando(true);
    const res = await fetch("/api/v1/settings/ligacoes-ia", { method: "DELETE" });
    setCancelando(false);
    const j = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    if (!res.ok) {
      toast.error(j.error?.message ?? t("Não consegui cancelar agora. Tente de novo em alguns minutos."));
      return;
    }
    toast.success(t("Cancelado. O custo sai da sua próxima fatura."));
    await aoCancelar();
  }
  if (!confirmando) {
    return (
      <Button variant="outline" onClick={() => setConfirmando(true)} data-testid="ligacoes-cancelar">
        {texto}
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm">{t("Tem certeza? O número é devolvido e não dá para recuperar o mesmo.")}</span>
      <Button variant="destructive" onClick={cancelar} disabled={cancelando} data-testid="ligacoes-cancelar-sim">
        {cancelando ? t("Cancelando…") : t("Sim, cancelar")}
      </Button>
      <Button variant="ghost" onClick={() => setConfirmando(false)}>
        {t("Voltar")}
      </Button>
    </div>
  );
}

function EmAnalise({ linha, aoCancelar }: { linha: NonNullable<Estado["linha"]>; aoCancelar: () => Promise<void> }) {
  const t = useT();
  return (
    <Card className="space-y-3 p-5" data-testid="ligacoes-em-analise">
      <h2 className="text-base font-semibold">{t("Documentos com a operadora")}</h2>
      <p className="text-sm">
        {t("Número escolhido:")} <strong>{linha.numeroLegivel}</strong>
      </p>
      <p className="text-sm text-muted-foreground">
        {t("A operadora costuma responder em 1 a 3 dias úteis. Você não precisa fazer nada: quando aprovar, esta página mostra o código para desviar o telefone da sua empresa. Nada é cobrado antes disso.")}
      </p>
      <BotaoCancelar aoCancelar={aoCancelar} texto={t("Desistir do pedido")} />
    </Card>
  );
}

function LinhaAtiva({ linha, estado, aoCancelar }: { linha: NonNullable<Estado["linha"]>; estado: Estado; aoCancelar: () => Promise<void> }) {
  const t = useT();
  const config = {
    numero: linha.numero,
    uso: linha.uso ?? "desvio",
    modo: linha.modo ?? null,
    segundos: linha.segundos ?? 20,
    celular: linha.celular ?? null,
    especial: linha.especial ?? null,
    situacaoDoEspecial: linha.situacaoDoEspecial ?? null,
  } as const;
  return (
    <div className="flex flex-col gap-6">
      <Card className="space-y-2 border-emerald-500/40 bg-emerald-50/40 p-5 dark:bg-emerald-900/10" data-testid="ligacoes-ativa">
        <p className="text-sm font-medium">{t("Pronto! A IA já atende neste número:")}</p>
        <p className="text-2xl font-semibold tracking-tight">{linha.numeroLegivel}</p>
        <p className="text-sm text-muted-foreground">
          {config.uso === "so_numero"
            ? t("Divulgue este número. Abaixo você escolhe se o seu celular toca primeiro ou se a IA atende tudo.")
            : t("Falta um passo: desviar o telefone da sua empresa para ele. Seus clientes continuam ligando para o número de sempre.")}
        </p>
      </Card>

      {estado.plano ? (
        <PlanoDeLigacoes uso={estado.plano} planos={estado.planos} recargas={estado.recargas} aoMudar={aoCancelar} />
      ) : (
        <Card className="space-y-3 p-5" data-testid="ligacoes-escolher-plano">
          <h2 className="text-base font-semibold">{t("Escolha seu plano de ligações")}</h2>
          <p className="text-sm text-muted-foreground">
            {t("Sua linha está no preço antigo (número + minuto avulso). Com um plano você sabe quantas ligações cabem no mês e acompanha tudo aqui.")}
          </p>
          <TabelaDePlanos planos={estado.planos} />
          <RegrasDoPlano minutoExtraCentavos={estado.minutoExtraCentavos} />
          <EscolherPlano planos={estado.planos} aoMudar={aoCancelar} />
        </Card>
      )}

      <UltimasLigacoes ligacoes={estado.ultimas ?? []} />

      <QuemAtende config={config} aoMudar={aoCancelar} />

      <AtendimentoEspecialCard key={`${config.especial?.inicio ?? ""}-${config.especial?.fim ?? ""}`} config={config} aoMudar={aoCancelar} />

      <p className="text-xs text-muted-foreground">
        {t("Para receber o resumo de cada ligação no seu WhatsApp, ligue a opção em Configurações › Notificações.")}
      </p>

      <div>
        <BotaoCancelar aoCancelar={aoCancelar} texto={t("Cancelar as ligações com IA")} />
      </div>
    </div>
  );
}

function EscolherPlano({ planos, aoMudar }: { planos: PlanoDeLigacao[]; aoMudar: () => Promise<void> }) {
  const t = useT();
  const [salvando, setSalvando] = useState<string | null>(null);
  async function escolher(id: string): Promise<void> {
    setSalvando(id);
    const res = await fetch("/api/v1/settings/ligacoes-ia/plano", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plano: id }),
    });
    setSalvando(null);
    if (!res.ok) {
      const j = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      toast.error(j.error?.message ?? t("Não deu certo. Tente de novo."));
      return;
    }
    toast.success(t("Plano atualizado. Os minutos novos já valem neste mês."));
    await aoMudar();
  }
  return (
    <div className="flex flex-wrap gap-2">
      {planos.map((p) => (
        <Button key={p.id} variant="outline" disabled={salvando !== null} onClick={() => void escolher(p.id)}>
          {salvando === p.id ? t("Mudando…") : `${t("Quero o")} ${p.nome}`}
        </Button>
      ))}
    </div>
  );
}
