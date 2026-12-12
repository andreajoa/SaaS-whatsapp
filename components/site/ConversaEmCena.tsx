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

const cenaES = {
  ...cenaBR,
  segmento: "DEMOSTRACIÓN · CLÍNICA",
  titulo: "La clínica cerró. La agenda sigue abierta.",
  descricao: "La IA consulta Google Calendar y ofrece un horario por WhatsApp. Recepción encuentra la conversación junto a la cita.",
  explorar: "Explorar el panel",
  pergunta: "¿Tienen espacio para una limpieza dental esta semana?",
  resposta: "Tengo el jueves a las 15:00 o el viernes a las 10:00. ¿Cuál prefieres?",
  escolha: "El jueves a las 15:00, por favor.",
  status: "CITA CONFIRMADA",
  data: "Jueves · 15:00",
  servico: "Ricardo · Limpieza dental",
};

export function ConversaEmCena({ espanhol = false }: { espanhol?: boolean }) {
  const cena = espanhol ? cenaES : cenaBR;
  return (
    <section className={s.story} aria-labelledby="conversa-titulo">
      <div className={s.frame}>
        <div className={s.copy}>
          <small>{cena.segmento}</small>
          <h2 id="conversa-titulo">{cena.titulo}</h2>
          <p>{cena.descricao}</p>
          <a href="#como-funciona" data-medir="cena-explorar">{cena.explorar} <ArrowDown size={17} aria-hidden /></a>
        </div>
        <div className={s.scene}>
          <div className={s.chat}>
            <strong><MessagesSquare aria-hidden size={20}/>{cena.cliente} <small>{cena.hora}</small></strong>
            <p>{cena.pergunta}</p>
            <p className={s.reply}>{cena.resposta} <CheckCheck size={16} aria-hidden /></p>
            <p className={s.choice}>{cena.escolha}</p>
          </div>
          <div className={s.booking}>
            <CalendarCheck aria-hidden size={32}/>
            <div><small>{cena.status}</small><strong>{cena.data}</strong>{cena.servico}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
