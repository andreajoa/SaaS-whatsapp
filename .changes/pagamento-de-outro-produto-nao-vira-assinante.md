---
impacto: nada_mudou
secao: corrigido
titulo: Pagamento de outro produto na mesma conta Stripe não recebe mais "assinatura ativa"
---

**Quando a conta Stripe é usada também por outro produto, todo comprador desse
produto recebia "sua assinatura está ativa" e entrava na lista de e-mails.** O
webhook recebe todo checkout da conta e mandava o aviso para qualquer endereço
que viesse no evento, mesmo sem assinatura nem organização.

**Agora o aviso, o lead e a marca no funil só acontecem quando o pagamento
pertence a uma organização desta instalação.** Assinaturas próprias continuam
avisando como antes; nada precisa ser configurado.
