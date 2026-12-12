import { ArrowDown, CalendarCheck, CheckCheck, MessagesSquare } from "lucide-react";
import s from "./conversa-em-cena.module.css";

const cenaBR = {
  segmento: "DEMONSTRAÇÃO · CLÍNICA",
  titulo: "A clínica fechou. A agenda continua aberta.",
  descricao: "Com os horários do Google Agenda, a IA oferece uma vaga pelo WhatsApp. A recepção encontra a conversa e o agendamento juntos.",
  explorar: "Explorar o painel",
  cliente: "Ricardo",
  hora: "23:47",
  pergunta: "Tem horário para limpeza esta semana?",
  resposta: "Tenho quinta às 15h ou sexta às 10h. Qual você prefere?",
  escolha: "Quinta às 15h, por favor.",
  status: "AGENDAMENTO CONFIRMADO",
  data: "Quinta · 15h",
  servico: "Ricardo · Limpeza",
};

export function ConversaEmCena() {
  return (
    <section className={s.story} aria-labelledby="conversa-titulo">
      <div className={s.frame}>
        <div className={s.copy}>
          <small>{cenaBR.segmento}</small>
          <h2 id="conversa-titulo">{cenaBR.titulo}</h2>
          <p>{cenaBR.descricao}</p>
          <a href="#como-funciona" data-medir="cena-explorar">{cenaBR.explorar} <ArrowDown size={17} aria-hidden /></a>
        </div>
        <div className={s.scene}>
          <div className={s.chat}>
            <strong><MessagesSquare aria-hidden size={20}/>{cenaBR.cliente} <small>{cenaBR.hora}</small></strong>
            <p>{cenaBR.pergunta}</p>
            <p className={s.reply}>{cenaBR.resposta} <CheckCheck size={16} aria-hidden /></p>
            <p className={s.choice}>{cenaBR.escolha}</p>
          </div>
          <div className={s.booking}>
            <CalendarCheck aria-hidden size={32}/>
            <div><small>{cenaBR.status}</small><strong>{cenaBR.data}</strong>{cenaBR.servico}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
