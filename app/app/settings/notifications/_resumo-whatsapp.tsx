"use client";

/**
 * RESUMO DE CADA ATENDIMENTO NO WHATSAPP DO DONO.
 *
 * Três ações e nada mais: escrever o número, ligar, mandar um teste. O teste
 * existe porque "vai chegar assim" só convence quando chega de verdade no
 * celular de quem vai receber.
 */
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useT } from "@/hooks/i18n/useT";

interface Estado {
  ativo: boolean;
  numero: string;
  disponivel: boolean;
}

async function chamar(method: "GET" | "PATCH" | "POST", body?: unknown): Promise<{ ok: boolean; data?: Estado; msg?: string }> {
  const res = await fetch("/api/v1/settings/resumo-whatsapp", {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json().catch(() => ({}))) as { data?: Estado; error?: { message?: string } };
  return { ok: res.ok, data: json.data, msg: json.error?.message };
}

export function ResumoNoWhatsApp() {
  const t = useT();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [numero, setNumero] = useState("");
  const [ativo, setAtivo] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [testando, setTestando] = useState(false);

  useEffect(() => {
    void chamar("GET").then((r) => {
      if (r.ok && r.data) {
        setEstado(r.data);
        setNumero(r.data.numero);
        setAtivo(r.data.ativo);
      }
    });
  }, []);

  async function salvar(): Promise<void> {
    setSalvando(true);
    const r = await chamar("PATCH", { ativo, numero });
    setSalvando(false);
    if (!r.ok || !r.data) {
      toast.error(r.msg ? t(r.msg) : t("Não consegui salvar. Tente de novo."));
      return;
    }
    setEstado(r.data);
    setNumero(r.data.numero);
    toast.success(
      r.data.ativo
        ? t("Pronto! Cada atendimento da IA vai chegar resumido no seu WhatsApp.")
        : t("Resumo no WhatsApp desligado."),
    );
  }

  async function testar(): Promise<void> {
    setTestando(true);
    const r = await chamar("POST");
    setTestando(false);
    if (r.ok) toast.success(t("Teste enviado. Confira o seu WhatsApp."));
    else toast.error(r.msg ? t(r.msg) : t("Não consegui mandar o teste agora. Tente de novo em alguns minutos."));
  }

  if (!estado || !estado.disponivel) return null;
  const mudou = numero !== estado.numero || ativo !== estado.ativo;

  return (
    <Card className="space-y-4 p-5" data-testid="resumo-whatsapp">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold">{t("Resumo de cada atendimento no seu WhatsApp")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              "Quando a IA termina de atender alguém, você recebe no seu WhatsApp pessoal: o nome e o telefone da pessoa, o que ela queria e o próximo passo. A conversa completa continua no painel.",
            )}
          </p>
        </div>
        <Switch
          checked={ativo}
          onCheckedChange={setAtivo}
          aria-label={t("Receber o resumo no WhatsApp")}
          data-testid="resumo-whatsapp-ativo"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="resumo-whatsapp-numero">{t("Seu WhatsApp pessoal")}</Label>
        <Input
          id="resumo-whatsapp-numero"
          data-testid="resumo-whatsapp-numero"
          inputMode="tel"
          autoComplete="tel"
          placeholder="(11) 99999-8888"
          value={numero}
          onChange={(e) => setNumero(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          {t(
            "Use um número diferente do que a IA atende. Fora do Brasil, comece com + e o código do país.",
          )}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button onClick={salvar} disabled={salvando || !mudou} data-testid="resumo-whatsapp-salvar">
          {salvando ? t("Salvando…") : t("Salvar")}
        </Button>
        <Button
          variant="outline"
          onClick={testar}
          disabled={testando || mudou || !estado.numero}
          data-testid="resumo-whatsapp-testar"
        >
          {testando ? t("Enviando…") : t("Mandar um resumo de teste")}
        </Button>
      </div>
    </Card>
  );
}
