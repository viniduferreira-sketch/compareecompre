import { z } from "zod";

export const telegramVisitSchema = z.object({ post_id: z.string().uuid(), device: z.enum(["mobile", "desktop"]) }).strict();

/** Count one anonymous visit when a page is opened from a Telegram post link (utm_source=telegram&utm_content=<post id>). */
export function recordTelegramVisit() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("utm_source") !== "telegram") return;
    const parsed = telegramVisitSchema.safeParse({ post_id: params.get("utm_content"), device: window.matchMedia("(max-width: 767px)").matches ? "mobile" : "desktop" });
    if (!parsed.success) return;
    const body = JSON.stringify(parsed.data);
    if (navigator.sendBeacon?.("/api/public/telegram-visit", new Blob([body], { type: "application/json" }))) return;
    void fetch("/api/public/telegram-visit", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true, credentials: "omit" }).catch(() => {});
  } catch { /* Measurement never affects the page. */ }
}
