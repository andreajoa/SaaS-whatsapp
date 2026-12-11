import { Phone } from "lucide-react";

import type { ContatoDaMarca } from "@/lib/marketing/contato";
import type { IdiomaDoSite } from "@/lib/mercado/paises";
import styles from "./contato.module.css";

const TEXTOS: Record<IdiomaDoSite, { ligar: string; whatsapp: string; titulo: string; detalhe: string }> = {
  "pt-BR": {
    ligar: "Ligar para o Atenza",
    whatsapp: "Falar com o Atenza no WhatsApp",
    titulo: "Fale com a gente agora",
    detalhe: "Ligação ou WhatsApp, 24 horas, inclusive fim de semana.",
  },
  es: {
    ligar: "Llamar a Atenza",
    whatsapp: "Hablar con Atenza por WhatsApp",
    titulo: "Habla con nosotros ahora",
    detalhe: "Llamada o WhatsApp, 24 horas, también fines de semana.",
  },
  en: {
    ligar: "Call Atenza",
    whatsapp: "Chat with Atenza on WhatsApp",
    titulo: "Talk to us now",
    detalhe: "Call or WhatsApp, 24/7, weekends included.",
  },
};

/** Logo do WhatsApp (marca de terceiro, desenhada inline: sem ícone no lucide). */
export function IconeWhatsApp({ size = 24 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden fill="currentColor">
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.06 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.48.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.32l-.34-.2-3.57.94.95-3.48-.22-.36a9.4 9.4 0 0 1-1.44-5.02c0-5.2 4.24-9.43 9.44-9.43a9.38 9.38 0 0 1 9.43 9.44c0 5.2-4.24 9.43-9.44 9.43m8.03-17.46A11.27 11.27 0 0 0 12.05.72C5.8.72.7 5.8.7 12.06c0 2 .52 3.95 1.52 5.67L.6 23.5l5.9-1.55a11.3 11.3 0 0 0 5.54 1.41h.01c6.25 0 11.35-5.09 11.35-11.34 0-3.03-1.18-5.88-3.32-8.02" />
    </svg>
  );
}

/**
 * Os dois botões fixos no canto da tela (ligar e WhatsApp), para o contato
 * ficar a um toque enquanto a pessoa rola a página.
 */
export function ContatoFlutuante({ contato, idioma }: { contato: ContatoDaMarca; idioma: IdiomaDoSite }) {
  const t = TEXTOS[idioma];
  return (
    <div className={styles.flutuante} lang={idioma}>
      <a href={contato.ligar} className={styles.botaoLigar} aria-label={`${t.ligar}: ${contato.exibicao}`} title={`${t.ligar}: ${contato.exibicao}`}>
        <Phone size={22} aria-hidden />
      </a>
      <a
        href={contato.whatsapp}
        target="_blank"
        rel="noopener noreferrer"
        className={styles.botaoWhatsApp}
        aria-label={t.whatsapp}
        title={t.whatsapp}
      >
        <IconeWhatsApp size={30} />
      </a>
    </div>
  );
}

/** Faixa de contato no rodapé, com o número visível e os dois botões. */
export function ContatoNoRodape({ contato, idioma }: { contato: ContatoDaMarca; idioma: IdiomaDoSite }) {
  const t = TEXTOS[idioma];
  return (
    <div className={styles.faixa} lang={idioma}>
      <div>
        <strong>{t.titulo}</strong>
        <span>{t.detalhe}</span>
      </div>
      <div className={styles.acoes}>
        <a href={contato.ligar} className={styles.acaoLigar}>
          <Phone size={18} aria-hidden />
          {contato.exibicao}
        </a>
        <a href={contato.whatsapp} target="_blank" rel="noopener noreferrer" className={styles.acaoWhatsApp}>
          <IconeWhatsApp size={20} />
          WhatsApp
        </a>
      </div>
    </div>
  );
}
