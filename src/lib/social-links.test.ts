import { describe, expect, it } from "vitest";
import {
  FACEBOOK_URL,
  SOCIAL_LINKS,
  TELEGRAM_URL,
} from "./social-links";

describe("social links shown in the footer", () => {
  it("points Telegram to the official channel", () => {
    expect(TELEGRAM_URL).toBe("https://t.me/compareecompre_ofertas");
  });

  it("points Facebook to the official page", () => {
    expect(FACEBOOK_URL).toBe("https://www.facebook.com/compareecomprehoje/");
  });

  it("lists only Telegram and Facebook for now, in that order", () => {
    expect(SOCIAL_LINKS.map((link) => link.id)).toEqual(["telegram", "facebook"]);
    expect(SOCIAL_LINKS.map((link) => link.href)).toEqual([TELEGRAM_URL, FACEBOOK_URL]);
  });

  it("keeps every link on https so no footer link downgrades the connection", () => {
    for (const link of SOCIAL_LINKS) {
      expect(link.href.startsWith("https://")).toBe(true);
    }
  });
});

describe("Telegram invitation banners", () => {
  it("tags the product-page banner link with its campaign", async () => {
    const { telegramInviteUrl } = await import("./social-links");
    expect(telegramInviteUrl("telegram_produto")).toBe("https://t.me/compareecompre_ofertas?utm_source=site&utm_medium=banner&utm_campaign=telegram_produto");
  });
});
