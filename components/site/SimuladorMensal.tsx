"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Mercado } from "@/lib/mercado/paises";
import { MOEDAS_SEM_CENTAVOS } from "@/lib/mercado/paises";
import type { PlanoId } from "@/lib/billing/planos";
import styles from "./SimuladorMensal.module.css";

const mensagens = {
  pt: {
    essencial: "Essencial",
    ia: "IA por mês",
    meta: "Meta por mês",
    margem: "Margem por venda",
    titulo: "Quantas vendas pagariam a conta do mês?",
    agenda: "O plano Essencial já inclui agendamento. Conecte o Google Agenda, defina os horários e teste uma reserva pelo WhatsApp.",
    custos: "Você paga a IA ao provedor. A Meta pode cobrar por algumas mensagens. Use seus próprios custos e, na margem, o que sobra de cada venda depois dos gastos variáveis.",
    ajuda: "Pedir ajuda com a conta pelo WhatsApp ↗",
    plano: "Plano mensal",
    exemplo: "Exemplo editável em ",
    fixo: ". Só o preço do plano é fixo.",
    mes: "/mês",
    invalido: "Informe custos a partir de zero e margem maior que zero.",
    termos: "Cartão obrigatório. A assinatura é cobrada automaticamente ao fim do teste se você não cancelar. IA e mensagens à parte.",
  },
  es: {
    essencial: "Esencial",
    ia: "IA al mes",
    meta: "Meta al mes",
    margem: "Ganancia por venta",
    titulo: "¿Cuántas ventas cubrirían el costo mensual?",
    agenda: "Incluye las citas de Google Calendar desde el plan Esencial. Conecta tu calendario y define tus horarios.",
    custos: "La IA se paga al proveedor. Meta puede cobrar ciertos mensajes. Usa tus propios costos y lo que te queda de cada venta después de los gastos variables.",
    ajuda: "Calcular mis costos por WhatsApp ↗",
    plano: "Plan mensual",
    exemplo: "Ejemplo editable en ",
    fixo: ". Solo el precio del plan es fijo.",
    mes: "/mes",
    invalido: "Ingresa costos desde cero y una ganancia positiva.",
    termos: "Requiere tarjeta. El plan se cobra automáticamente al terminar la prueba si no cancelas. IA y mensajes aparte.",
  },
} as const;

type Props = {
  mercado: Mercado;
  planos: PlanoId[];
  es?: boolean;
  whatsapp?: string;
  dias: number;
};

export function SimuladorMensal({ mercado, planos, es = false, whatsapp, dias }: Props) {
  const area = useRef<HTMLElement>(null);
  useEffect(() => {
    const alvo = area.current;
    if (!alvo || typeof IntersectionObserver === "undefined") return;
    // Há um contato direto na simulação. Evita sobrepor campos em telas estreitas.
    const observer = new IntersectionObserver(([entry]) => {
      alvo.toggleAttribute("data-simulador-visivel", Boolean(entry?.isIntersecting));
    });
    observer.observe(alvo);
    return () => observer.disconnect();
  }, []);
  const texto = es ? mensagens.es : mensagens.pt;
  const [id, selecionar] = useState(planos[0]);
  const fator = MOEDAS_SEM_CENTAVOS.has(mercado.moeda) ? 1 : 100;
  const base = mercado.precos.essencial / fator;
  const [ia, mudarIA] = useState(String(mercado.moeda === "BRL" ? 20 : Math.ceil(base / 5)));
  const [meta, mudarMeta] = useState("0");
  const [margem, mudarMargem] = useState(String(mercado.moeda === "BRL" ? 60 : Math.ceil(base / 2)));
  if (!id) return null;
  const nomes = { essencial: texto.essencial, pro: "Pro", ilimitado: "Ilimitado" };
  const dinheiro = (n: number) => new Intl.NumberFormat(mercado.locale, {
    style: "currency", currency: mercado.moeda, minimumFractionDigits: 0,
    maximumFractionDigits: fator === 1 ? 0 : 2,
  }).format(n / fator);
  const ler = (s: string) => {
    const valor = s.trim().replace(",", ".");
    if (!(fator === 1 ? /^\d{1,9}$/ : /^\d{1,9}(\.\d{1,2})?$/).test(valor)) return NaN;
    return Math.round(Number(valor) * fator);
  };
  const total = mercado.precos[id] + ler(ia) + ler(meta);
  const vendas = Math.ceil(total / ler(margem));
  const valido = Number.isFinite(vendas) && vendas > 0;
  const campos = [
    [texto.ia, ia, mudarIA],
    [texto.meta, meta, mudarMeta],
    [texto.margem, margem, mudarMargem],
  ] as const;
  const mensagem = es
    ? `Hola, estoy evaluando el plan ${nomes[id]}. ¿Me ayudan a estimar los gastos de IA y WhatsApp para mi negocio?`
    : `Olá! Estou avaliando o plano ${nomes[id]}. Podem me ajudar a estimar os gastos com IA e WhatsApp para o meu negócio?`;
  return (
    <section ref={area} id="simular" className={styles.wrap} aria-labelledby="titulo-conta">
      <div className={styles.copy}>
        <h2 id="titulo-conta">{texto.titulo}</h2>
        <p>{texto.agenda}</p>
        <p>{texto.custos}</p>
        {whatsapp && <a className={styles.help} data-medir="simular-whatsapp" href={whatsapp.split("?")[0]+"?text="+encodeURIComponent(mensagem)}>
          {texto.ajuda}
        </a>}
      </div>
      <div className={styles.sheet}>
        <label>{texto.plano}
          <select value={id} onChange={e => selecionar(planos.find(p => p === e.target.value))} data-medir="simular-plano">
            {planos.map(p => <option key={p} value={p}>{nomes[p]} · {dinheiro(mercado.precos[p])}</option>)}
          </select>
        </label>
        <div className={styles.fields}>
          {campos.map(([nome, valor, alterar]) => <label key={nome}>{nome}
            <input inputMode="decimal" maxLength={12} value={valor} onChange={e => alterar(e.target.value)} />
          </label>)}
        </div>
        <small>{texto.exemplo}{mercado.moeda}{texto.fixo}</small>
        <div aria-live="polite" className={styles.result}>
          {valido ? <>
            <strong>{dinheiro(total)}{texto.mes}</strong>
            <span>{vendas.toLocaleString(mercado.locale)} {es ? (vendas === 1 ? "venta adicional" : "ventas adicionales") : (vendas === 1 ? "venda extra" : "vendas extras")}</span>
          </> : <span>{texto.invalido}</span>}
        </div>
        <Link data-medir={`simular-${id}`} className={styles.cta} href={`/signup?plano=${id}${es ? "&lang=es" : ""}`}>
          {es ? `Probar ${nomes[id]} por ${dias} días` : `Testar o ${nomes[id]} por ${dias} dias`} →
        </Link>
        <small>{texto.termos}</small>
      </div>
    </section>
  );
}
