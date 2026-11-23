import { createFileRoute } from "@tanstack/react-router";
import { adminHead } from "@/components/admin/admin-shared";
import { TelegramQueue } from "@/components/admin/TelegramQueue";
import { FacebookQueue } from "@/components/admin/FacebookQueue";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_authenticated/admin/marketing")({
  staticData: { sitemap: false },
  head: () => adminHead("Marketing", "Gerenciamento dos posts do Telegram e da Página do Facebook do Compare e Compre."),
  component: Marketing,
});

function Marketing() {
  return <Tabs defaultValue="telegram" className="min-w-0"><TabsList className="mb-6 h-auto max-w-full flex-wrap"><TabsTrigger value="telegram" className="whitespace-normal">Gerenciar Telegram</TabsTrigger><TabsTrigger value="facebook" className="whitespace-normal">Gerenciar Página do Facebook</TabsTrigger></TabsList><TabsContent value="telegram"><TelegramQueue /></TabsContent><TabsContent value="facebook"><FacebookQueue /></TabsContent></Tabs>;
}
