// Fonte única dos links de redes sociais exibidos no rodapé e em outros blocos.
// Adicionar uma rede nova = escrever um item aqui + um ícone em SocialIcons.tsx.

export type SocialLinkId = "telegram" | "facebook";

export interface SocialLink {
  id: SocialLinkId;
  label: string;
  href: string;
}

export const TELEGRAM_URL = "https://t.me/compareecompre_ofertas";
export const FACEBOOK_URL = "https://www.facebook.com/compareecomprehoje/";

export const SOCIAL_LINKS: SocialLink[] = [
  { id: "telegram", label: "Telegram", href: TELEGRAM_URL },
  { id: "facebook", label: "Facebook", href: FACEBOOK_URL },
];
