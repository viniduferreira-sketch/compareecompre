import { createFileRoute } from "@tanstack/react-router";
import { adminHead } from "@/components/admin/admin-shared";
import { TelegramQueue } from "@/components/admin/TelegramQueue";

export const Route = createFileRoute("/_authenticated/admin/marketing")({
  staticData: { sitemap: false },
  head: () => adminHead("Marketing", "Fila de posts do canal do Telegram, com aprovação, regras de envio e métricas."),
  component: TelegramQueue,
});
