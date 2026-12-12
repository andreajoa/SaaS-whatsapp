"use client";

import Link from "next/link";
import { useState } from "react";
import type { Mercado } from "@/lib/mercado/paises";
import { MOEDAS_SEM_CENTAVOS } from "@/lib/mercado/paises";
import type { PlanoId } from "@/lib/billing/planos";
import styles from "./SimuladorMensal.module.css";

type Props = {
  mercado: Mercado;
  planos: PlanoId[];
  es?: boolean;
  whatsapp?: string;
  dias: number;
};

export function SimuladorMensal({ mercado, planos, es = false, whatsapp, dias }: Props) {
  const [id, selecionar] = useState(planos[0]);
  const fator = MOEDAS_SEM_CENTAVOS.has(mercado.moeda) ? 1 : 100;
  const base = mercado.precos.essencial / fator;
  const [ia, mudarIA] = useState(String(mercado.moeda === "BRL" ? 20 : Math.ceil(base / 5)));
  const [meta, mudarMeta] = useState("0");
  const [margem, mudarMargem] = useState(String(mercado.moeda === "BRL" ? 60 : Math.ceil(base / 2)));
  if (!id) return null;
  const nomes = { essencial: es ? "Esencial" : "Essencial", pro: "Pro", ilimitado: "Ilimitado" };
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
    [es ? "IA al mes" : "IA por mês", ia, mudarIA],
    [es ? "Meta al mes" : "Meta por mês", meta, mudarMeta],
    [es ? "Ganancia por venta" : "Margem por venda", margem, mudarMargem],
  ] as const;
  const mensagem = es
    ? `Hola, estoy evaluando el plan ${nomes[id]}. ¿Me ayudan a estimar los gastos de IA y WhatsApp para mi negocio?`
    : `Olá! Estou avaliando o plano ${nomes[id]}. Podem me ajudar a estimar os gastos com IA e WhatsApp para o meu negócio?`;
  return (
    <section id="simular" className={styles.wrap} aria-labelledby="titulo-conta">
      <div className={styles.copy}>
        <h2 id="titulo-conta">{es ? "¿Cuántas ventas cubrirían el costo mensual?" : "Quantas vendas pagariam a conta do mês?"}</h2>
        <p>{es ? "Incluye las citas de Google Calendar desde el plan Esencial. Conecta tu calendario y define tus horarios." : "O plano Essencial já inclui agendamento. Conecte o Google Agenda, defina os horários e teste uma reserva pelo WhatsApp."}</p>
        <p>{es ? "La IA se paga al proveedor. Meta puede cobrar ciertos mensajes. Usa tus propios costos y lo que te queda de cada venta después de los gastos variables." : "Você paga a IA ao provedor. A Meta pode cobrar por algumas mensagens. Use seus próprios custos e, na margem, o que sobra de cada venda depois dos gastos variáveis."}</p>
        {whatsapp && <a className={styles.help} data-medir="simular-whatsapp" href={whatsapp.split("?")[0]+"?text="+encodeURIComponent(mensagem)}>
          {es ? "Calcular mis costos por WhatsApp ↗" : "Pedir ajuda com a conta pelo WhatsApp ↗"}
        </a>}
      </div>
      <div className={styles.sheet}>
        <label>{es ? "Plan mensual" : "Plano mensal"}
          <select value={id} onChange={e => selecionar(planos.find(p => p === e.target.value))} data-medir="simular-plano">
            {planos.map(p => <option key={p} value={p}>{nomes[p]} · {dinheiro(mercado.precos[p])}</option>)}
          </select>
        </label>
        <div className={styles.fields}>
          {campos.map(([nome, valor, alterar]) => <label key={nome}>{nome}
            <input inputMode="decimal" maxLength={12} value={valor} onChange={e => alterar(e.target.value)} />
          </label>)}
        </div>
        <small>{es ? "Ejemplo editable en " : "Exemplo editável em "}{mercado.moeda}{es ? ". Solo el precio del plan es fijo." : ". Só o preço do plano é fixo."}</small>
        <div aria-live="polite" className={styles.result}>
          {valido ? <>
            <strong>{dinheiro(total)}{es ? "/mes" : "/mês"}</strong>
            <span>{vendas.toLocaleString(mercado.locale)} {es ? (vendas === 1 ? "venta adicional" : "ventas adicionales") : (vendas === 1 ? "venda extra" : "vendas extras")}</span>
          </> : <span>{es ? "Ingresa costos desde cero y una ganancia positiva." : "Informe custos a partir de zero e margem maior que zero."}</span>}
        </div>
        <Link data-medir={`simular-${id}`} className={styles.cta} href={`/signup?plano=${id}${es ? "&lang=es" : ""}`}>
          {es ? `Probar ${nomes[id]} por ${dias} días` : `Testar o ${nomes[id]} por ${dias} dias`} →
        </Link>
        <small>{es ? "Requiere tarjeta. El plan se cobra automáticamente al terminar la prueba si no cancelas. IA y mensajes aparte." : "Cartão obrigatório. A assinatura é cobrada automaticamente ao fim do teste se você não cancelar. IA e mensagens à parte."}</small>
      </div>
    </section>
  );
}
