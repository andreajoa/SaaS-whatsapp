import { visitanteAtual } from "@/lib/mercado/visitante";
import { precoLegivelNoMercado } from "@/lib/mercado/paises";
import { contatoOficial } from "@/lib/marketing/contato";
import { env } from "@/lib/env";
import { DIAS_DE_TRIAL, instalacaoCobra, ehPlanoConhecido, PLANOS, precoDoPlano, mercadoCobradoParaPlanos, ORDEM_DOS_PLANOS } from "@/lib/billing/planos";
import Link from "next/link";

import { SignupForm } from "@/components/auth/SignupForm";
import { branding } from "@/lib/branding";
import { verifyInviteToken } from "@/lib/auth/invite-token";
import { createClient } from "@/lib/supabase/server";
import { normalizarIdioma } from "@/lib/i18n/idiomas";
import { traduzir } from "@/lib/i18n/dicionario";
import { idiomaPublicoDoAcesso } from "@/lib/mercado/idioma-publico-server";
import { traduzirAcessoEmIngles } from "@/lib/mercado/idioma-publico-en";

const mensagens = {
  pt: {
    interesse: "Plano de interesse",
    mes: "/mês",
    planos: "Ver planos",
    ajuda: "Tirar dúvidas pelo WhatsApp",
  },
  es: {
    interesse: "Plan de interés",
    mes: "/mes",
    planos: "Ver planes",
    ajuda: "Consultar por WhatsApp",
  },
} as const;

const avisoTesteBR = `Depois do cadastro, escolha o plano e informe o cartão para iniciar o teste de ${DIAS_DE_TRIAL} dias. A assinatura começa a ser cobrada automaticamente se você não cancelar antes. O consumo de IA é pago à parte.`;

export async function generateMetadata() {
  return { title: await idiomaPublicoDoAcesso() ? "Create account" : "Criar conta" };
}

/**
 * Aceita `?invite=<token>`: é o caminho de quem foi convidado e ainda não tem
 * conta. Sem isso, essa pessoa criava uma conta comum, e o provisionamento —
 * sem encontrar vínculo nenhum — abria uma organização e a tornava admin dela.
 *
 * O token só é lido aqui para MONTAR a tela (esconder o nome da empresa, travar
 * o e-mail). Quem decide o que ele vale é o servidor, duas vezes: ao criar a
 * conta e ao confirmar o e-mail.
 */
export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string; plano?: string; lang?: string }>;
}) {
  const { invite, plano, lang } = await searchParams;
  const es = !invite && lang === "es";
  const texto = es ? mensagens.es : mensagens.pt;
  const comercial = !invite && instalacaoCobra();
  const contato = comercial ? contatoOficial(env.NEXT_PUBLIC_APP_URL, es ? "es" : "pt-BR") : null;
  const mercado = comercial && plano && ehPlanoConhecido(plano) ? (await visitanteAtual()).mercado : null;
  const vendidos = mercado ? ORDEM_DOS_PLANOS.filter(p => precoDoPlano(p, mercado.moeda) !== null) : [];
  const escolha = plano && ehPlanoConhecido(plano) && vendidos.includes(plano) ? PLANOS[plano] : null;
  const preco = escolha && mercado
    ? precoLegivelNoMercado(escolha.id, mercadoCobradoParaPlanos(mercado, vendidos)) : null;
  const payload = invite ? verifyInviteToken(invite) : null;
  const convite = invite && payload ? { token: invite, email: payload.email } : undefined;
  const conviteExpirado = Boolean(invite) && !payload;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const idioma = es ? "es" : normalizarIdioma(
    (user?.user_metadata?.locale as string | undefined) ?? null,
  );
  const ingles = Boolean(await idiomaPublicoDoAcesso());
  const t = (texto: string) => ingles ? traduzirAcessoEmIngles(texto) : traduzir(texto, idioma);

  return (
    <div className="space-y-6">
      <div className="space-y-1.5 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">{t("Criar conta")}</h1>
        <p className="text-sm text-muted-foreground">
          {convite
            ? t("Crie sua senha para entrar na empresa que te convidou")
            : `${t("Comece a usar o")} ${branding().name} ${t("em minutos")}`}
        </p>
      </div>

      {conviteExpirado && (
        <p
          role="alert"
          className="rounded-md border border-amber-300/60 bg-amber-50 px-4 py-3 text-sm dark:border-amber-500/30 dark:bg-amber-950/20"
        >
          {t(
            "Esse convite expirou ou não é mais válido. Peça um novo a quem te convidou — criar uma conta agora abriria uma empresa nova, e não é isso que você quer.",
          )}
        </p>
      )}

      {comercial && !ingles && (idioma === "pt-BR" || es) && (
        <div className="space-y-2 text-sm text-muted-foreground">
          {escolha && <p className="font-semibold text-foreground" data-testid="plano-de-interesse">
            {texto.interesse} · {es && escolha.id === "essencial" ? "Esencial" : escolha.nome} · {preco}{texto.mes}
          </p>}
          <p>{es ? `Después del registro, elige tu plan e ingresa la tarjeta para probarlo durante ${DIAS_DE_TRIAL} días. El cobro es automático si no cancelas antes. IA y mensajes aparte.` : avisoTesteBR}{" "}
            <Link href={es ? "/es#planos" : "/precos"} className="underline">{texto.planos}</Link>
          </p>
        </div>
      )}
      <SignupForm convite={convite} ingles={ingles} espanhol={es} />
      {contato && <p className="text-center text-sm">
        <a className="underline underline-offset-4" href={contato.whatsapp}>{texto.ajuda}</a>
      </p>}

      <p className="text-center text-sm text-muted-foreground">
        {t("Já tem conta?")}{" "}
        <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
          {t("Entrar")}
        </Link>
      </p>
    </div>
  );
}
