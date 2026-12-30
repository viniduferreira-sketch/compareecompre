import { ArrowRight } from "lucide-react";

import planeIcon from "@/assets/telegram/plane-white.webp.asset.json";
import { TelegramIcon } from "@/components/marketplace/SocialIcons";
import { recordOutboundClick } from "@/lib/outbound-clicks";
import { telegramInviteUrl } from "@/lib/social-links";

const INVITE_URL = telegramInviteUrl("telegram_produto");

/** Invitation to the Telegram offers group, shown under the price card of every product page. */
export function TelegramProductCard({ productId, category }: { productId: string; category?: string | null | undefined }) {
  return (
    <aside aria-labelledby="telegram-product-card-title" className="relative overflow-hidden rounded-2xl bg-telegram-card p-4 text-telegram-foreground">
      <img
        src={planeIcon.url}
        alt=""
        width={360}
        height={351}
        loading="lazy"
        className="pointer-events-none absolute -right-5 -top-4 w-24 rotate-6 select-none"
      />
      <div className="flex items-center gap-3 pr-16">
        <span className="flex size-[52px] shrink-0 items-center justify-center rounded-full bg-white">
          <TelegramIcon className="size-8 text-telegram-card" />
        </span>
        <div className="min-w-0">
          <p id="telegram-product-card-title" className="font-display text-base font-bold leading-tight">Ofertas reais no seu Telegram</p>
          <p className="mt-1 text-sm leading-snug text-telegram-card-soft">Só queda de preço verificada. Grátis.</p>
        </div>
      </div>
      <a
        href={INVITE_URL}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => recordOutboundClick({ id: productId, source: "telegram", store: "Telegram", category }, "banner-telegram-produto")}
        className="relative mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-telegram-card-link transition-colors hover:bg-telegram-card-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        Entrar no grupo <ArrowRight className="size-4" aria-hidden />
      </a>
    </aside>
  );
}
