---
impacto: nada_mudou
secao: corrigido
titulo: Pagamento de outro produto na mesma conta Stripe não recebe mais "assinatura ativa"
---

**Comprador de outro produto da mesma conta Stripe recebia "assinatura ativa".**
O webhook recebe todo checkout da conta e mandava o aviso, e a sequência de
propaganda, para qualquer endereço que viesse no evento, mesmo sem assinatura
nem organização.

**Agora o aviso, o lead e o funil só valem para pagamento desta instalação.**
Assinaturas próprias continuam avisando como antes; nada precisa ser configurado.
