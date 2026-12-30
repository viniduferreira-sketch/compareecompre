import planeIcon from "@/assets/telegram/plane.webp.asset.json";
import { Button } from "@/components/ui/button";
import { TELEGRAM_URL } from "@/lib/social-links";

/** Official Compare e Compre channel. Keep the URL in one place so header, footer and banners never diverge. */
export const TELEGRAM_CHANNEL_URL = TELEGRAM_URL;

/** Highlight card that drives the home audience to the Telegram channel. */
export function TelegramChannelBanner() {
  return (
    <section
      aria-labelledby="telegram-channel-title"
      className="mx-auto max-w-7xl px-5 py-8 lg:px-8 lg:py-10"
    >
      <div className="grid gap-5 rounded-[14px] border border-telegram-border bg-telegram-soft p-6 shadow-card sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:p-8 lg:p-10">
        <span className="flex size-20 shrink-0 items-center justify-center rounded-full bg-card shadow-card sm:size-24">
          <img
            src={planeIcon.url}
            alt=""
            width={560}
            height={454}
            loading="lazy"
            className="size-12 object-contain sm:size-16"
          />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase text-telegram-deep">Canal do Telegram</p>
          <h2
            id="telegram-channel-title"
            className="mt-1 max-w-3xl font-display text-2xl font-extrabold leading-tight text-foreground md:text-3xl"
          >
            Receba as melhores ofertas antes de todo mundo
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground md:text-base">
            Alertas de ofertas que valem a pena e cupons exclusivos, direto no canal. Só entra o
            que passou pela nossa comparação de preços.
          </p>
        </div>
        <Button asChild variant="telegram" size="lg" className="shrink-0">
          <a href={TELEGRAM_CHANNEL_URL} target="_blank" rel="noopener noreferrer">
            Entrar no canal
          </a>
        </Button>
      </div>
    </section>
  );
}
