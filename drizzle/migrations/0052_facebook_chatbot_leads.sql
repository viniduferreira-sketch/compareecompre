CREATE TABLE public.facebook_connected_pages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), page_id text NOT NULL UNIQUE, page_name text NOT NULL, page_picture_url text,
 page_access_token text NOT NULL, ativo boolean NOT NULL DEFAULT false, responses_enabled boolean NOT NULL DEFAULT false,
 subscribed_at timestamptz, connected_by uuid NOT NULL, connected_at timestamptz NOT NULL DEFAULT now(), last_error text
);
GRANT SELECT (id,page_id,page_name,page_picture_url,ativo,responses_enabled,subscribed_at,connected_by,connected_at,last_error) ON public.facebook_connected_pages TO authenticated;
GRANT ALL ON public.facebook_connected_pages TO service_role;
ALTER TABLE public.facebook_connected_pages ENABLE ROW LEVEL SECURITY;
CREATE POLICY facebook_pages_admin_read ON public.facebook_connected_pages FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='admin'));
CREATE TABLE public.chatbot_page_config (
 page_id text PRIMARY KEY REFERENCES public.facebook_connected_pages(page_id), palavras_gatilho text[] NOT NULL DEFAULT ARRAY['quero','link','preço','quanto custa','onde compro','manda o link','cupom','desconto','interesse'],
 mensagem_privada text NOT NULL DEFAULT 'Oi! Vi seu comentário 😊 Aqui no Compare e Compre a gente avisa de promoções parecidas direto aqui no Messenger. Posso te mandar? Responde SIM pra confirmar, ou PARAR se não quiser 🙂',
 mensagem_confirmacao text NOT NULL DEFAULT 'Perfeito! ✅ A partir de agora você recebe ofertas assim por aqui. Pra sair é só mandar PARAR a qualquer momento.',
 palavras_confirmacao text[] NOT NULL DEFAULT ARRAY['sim','confirmo','quero','pode','ok'], palavras_recusa text[] NOT NULL DEFAULT ARRAY['não','para','parar','sair','cancelar'], updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.chatbot_page_config TO authenticated;
GRANT ALL ON public.chatbot_page_config TO service_role;
ALTER TABLE public.chatbot_page_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY chatbot_config_admin_read ON public.chatbot_page_config FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='admin'));
CREATE TABLE public.chatbot_leads (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), page_id text NOT NULL REFERENCES public.facebook_connected_pages(page_id), psid text, nome text,
 comentario_original text NOT NULL, comment_id text NOT NULL, status text NOT NULL DEFAULT 'aguardando_confirmacao' CHECK (status IN ('aguardando_confirmacao','confirmado','recusado')),
 created_at timestamptz NOT NULL DEFAULT now(), confirmed_at timestamptz, refused_at timestamptz, confirmation_text text, consent_prompt text NOT NULL,
 private_reply_at timestamptz, error_message text, UNIQUE(page_id,comment_id)
);
GRANT SELECT ON public.chatbot_leads TO authenticated;
GRANT ALL ON public.chatbot_leads TO service_role;
ALTER TABLE public.chatbot_leads ENABLE ROW LEVEL SECURITY;
CREATE POLICY chatbot_leads_admin_read ON public.chatbot_leads FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='admin'));
CREATE INDEX chatbot_leads_psid ON public.chatbot_leads(page_id,psid);
CREATE INDEX chatbot_leads_created ON public.chatbot_leads(created_at DESC);
CREATE TABLE public.chatbot_received_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), page_id text NOT NULL REFERENCES public.facebook_connected_pages(page_id), psid text NOT NULL, message_id text NOT NULL UNIQUE, text text NOT NULL, received_at timestamptz NOT NULL, lead_id uuid REFERENCES public.chatbot_leads(id)
);
GRANT SELECT ON public.chatbot_received_messages TO authenticated;
GRANT ALL ON public.chatbot_received_messages TO service_role;
ALTER TABLE public.chatbot_received_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY chatbot_messages_admin_read ON public.chatbot_received_messages FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='admin'));
CREATE TABLE public.facebook_chatbot_oauth_states (
 state_hash text PRIMARY KEY, user_id uuid NOT NULL, browser_hash text NOT NULL, expires_at timestamptz NOT NULL, consumed_at timestamptz
);
GRANT ALL ON public.facebook_chatbot_oauth_states TO service_role;
ALTER TABLE public.facebook_chatbot_oauth_states ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.facebook_chatbot_events (
 event_id text PRIMARY KEY, page_id text NOT NULL, status text NOT NULL DEFAULT 'processing', error_message text, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.facebook_chatbot_events TO service_role;
ALTER TABLE public.facebook_chatbot_events ENABLE ROW LEVEL SECURITY;