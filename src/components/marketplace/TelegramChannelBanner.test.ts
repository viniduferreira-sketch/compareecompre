import { describe, expect, it } from "vitest";
import { TELEGRAM_CHANNEL_URL } from "./TelegramChannelBanner";

describe("banner do canal de Telegram", () => {
  it("aponta para o canal oficial do Compare e Compre", () => {
    expect(TELEGRAM_CHANNEL_URL).toBe("https://t.me/compareecompre_ofertas");
  });
});
