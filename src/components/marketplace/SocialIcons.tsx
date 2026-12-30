// Marcas das redes sociais em SVG inline (currentColor), no mesmo tamanho dos
// links de texto do rodapé. Não usamos ícones de marca da biblioteca de ícones
// porque ela os descontinuou e o desenho não bate com o das plataformas.

import type { ReactElement } from "react";

interface IconProps {
  className?: string;
}

export function TelegramIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.465-1.21.258-1.91.177-.165 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
    </svg>
  );
}

export function FacebookIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.625a3.75 3.75 0 0 0-.653-.044 26.526 26.526 0 0 0-.734-.007c-1.862 0-2.566.702-2.566 2.57v1.501h3.802l-.491 3.667h-3.311v7.98C19.25 23.087 24 18.014 24 11.802 24 5.29 18.718 0 12 0S0 5.29 0 11.802c0 6.212 4.751 11.285 9.101 11.889z" />
    </svg>
  );
}

export const SOCIAL_ICONS: Record<string, (props: IconProps) => ReactElement> = {
  telegram: TelegramIcon,
  facebook: FacebookIcon,
};
