import { ArrowDown, CalendarCheck, CheckCheck, MessagesSquare } from "lucide-react";
import s from "./conversa-em-cena.module.css";

export function ConversaEmCena() {
  return (
    <section className={s.story} aria-labelledby="conversa-titulo">
      <div className={s.frame}>
        <div className={s.copy}>
          <small>DEMONSTRAÇÃO · CLÍNICA</small>
          <h2 id="conversa-titulo">A clínica fechou. A agenda continua aberta.</h2>
          <p>Com os horários do Google Agenda, a IA oferece uma vaga pelo WhatsApp. A recepção encontra a conversa e o agendamento juntos.</p>
          <a href="#como-funciona" data-medir="cena-explorar">Explorar o painel <ArrowDown size={17} aria-hidden /></a>
        </div>
        <div className={s.scene}>
          <div className={s.chat}>
            <strong><MessagesSquare aria-hidden size={20}/> Ricardo <small>23:47</small></strong>
            <p>Tem horário para limpeza esta semana?</p>
            <p className={s.reply}>Tenho quinta às 15h ou sexta às 10h. Qual você prefere? <CheckCheck size={16} aria-hidden /></p>
            <p className={s.choice}>Quinta às 15h, por favor.</p>
          </div>
          <div className={s.booking}>
            <CalendarCheck aria-hidden size={32}/>
            <div><small>AGENDAMENTO CONFIRMADO</small><strong>Quinta · 15h</strong>Ricardo · Limpeza</div>
          </div>
        </div>
      </div>
    </section>
  );
}
