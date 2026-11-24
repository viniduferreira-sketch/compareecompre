# Chatbot & Leads — teste manual pendente

Implementação somente para Facebook nesta fase. O agendamento de posts da Página é independente e permanece inalterado.

## Configuração

- App ID: `1136044882469365`.
- `FACEBOOK_APP_SECRET` salvo no armazenamento seguro; nunca copiar para código ou navegador.
- A chave de cifragem dos tokens de página e o token de verificação do webhook estão no armazenamento seguro.
- OAuth: `https://compareecompre.com/admin/integracoes/facebook/callback`.
- Webhook solicitado: `https://compareecompre.com/api/webhooks/facebook`.
- Handler público equivalente: `https://compareecompre.com/api/public/webhooks/facebook`. Caso a hospedagem restrinja o alias externo, usar este endereço na Meta.
- A assinatura HMAC de todo POST é obrigatória, independentemente da verificação GET.
- Permissões solicitadas: `pages_show_list`, `pages_manage_metadata`, `pages_messaging`, `pages_read_engagement`.
- A Meta pode exigir aprovação das permissões para usuários sem papel no aplicativo. Verificar também acesso aos eventos de comentários conforme a configuração do app; não foi concedida nenhuma permissão real durante a implementação.

## Antes de testar na Meta

Não foi publicada esta versão. O endereço de retorno já cadastrado aponta para a produção, que ainda não contém este callback: o fluxo real não pode terminar nessa URL antes da disponibilização autorizada. Alternativamente, o proprietário pode cadastrar na Meta um endereço de ambiente de teste publicamente acessível e autorizar sua utilização; não alterar a URI silenciosamente.

As páginas novas começam inativas. Ativar uma página inscreve `feed` e `messages`, mas **não autoriza respostas**. O controle separado “Autorizar respostas para teste manual” precisa de confirmação antes de qualquer envio real.

## Roteiro do proprietário

1. Conectar Facebook e conferir nome, foto e ID das páginas.
2. Ativar apenas a página de teste; conferir inscrição dos eventos na Meta.
3. Ajustar as palavras e mensagens; salvar.
4. Autorizar respostas para teste nessa página.
5. Comentar uma palavra de gatilho em conteúdo elegível; conferir a resposta privada e o lead aguardando.
6. Responder SIM; conferir confirmação, data e mensagem.
7. Responder PARAR; conferir recusa. Nenhum envio deve ocorrer para a recusa.
8. Enviar outra mensagem; conferir sua leitura no painel sem resposta automática.
9. Desligar as respostas ao terminar.

## Limites relevantes

- A API correta é `POST /{page-id}/messages` com `recipient.comment_id`, não `/{comment-id}/messages`.
- O ID do autor recebido no evento de comentário não é tratado como PSID; a associação usa somente `recipient_id` devolvido pela Meta. Se não for fornecido, o erro fica visível e nenhuma confirmação é atribuída por suposição.
- Uma resposta privada por comentário; janela de sete dias. A confirmação automática respeita a janela de resposta de 24 horas após a mensagem recebida.
- Consentimento registrado **não** autoriza sozinho disparos promocionais ilimitados fora das regras de mensagens da Meta. Essa fase não tem broadcast, envio manual ou agendamento de mensagens de marketing.
- Eventos repetidos não reenviam mensagens. Falhas ou respostas incertas ficam registradas sem repetição automática, evitando duplicação.
- Tokens de página são cifrados com AES-GCM, vinculados ao ID da página e proibidos nas leituras do navegador; leads e mensagens são privados e somente administradores podem visualizá-los.

## Verificado

55 testes automatizados; fluxo do admin com registros temporários e API simulada: salvar/recarregar configuração, três estados de consentimento, filtros, mensagem sem palavra de confirmação, assinatura inválida e callback inválido. Celular em 360/375/390 px sem rolagem lateral da página. Testes de permissões confirmaram bloqueio de tokens inclusive para o navegador do administrador e acesso anônimo negado. Registros temporários removidos. Nenhuma conta Meta conectada e nenhuma mensagem real enviada.