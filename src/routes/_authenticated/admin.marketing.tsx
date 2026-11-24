import { createFileRoute } from "@tanstack/react-router";
import { adminHead } from "@/components/admin/admin-shared";
import { TelegramQueue } from "@/components/admin/TelegramQueue";
import { FacebookQueue } from "@/components/admin/FacebookQueue";
import { ChatbotLeads } from "@/components/admin/ChatbotLeads";
import { useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_authenticated/admin/marketing")({
  staticData: { sitemap: false },
  head: () => adminHead("Marketing", "Posts do Telegram e Facebook, contas conectadas e leads com consentimento no Compare e Compre."),
  component: Marketing,
});

function Marketing() {
  const [tab, setTab] = useState("telegram");
  const [connectionError, setConnectionError] = useState(false);
  useEffect(() => {
    const status = new URLSearchParams(window.location.search).get("chatbot");
    if (status) { setTab("chatbot"); setConnectionError(status === "erro"); }
  }, []);
  return <Tabs value={tab} onValueChange={setTab} className="min-w-0"><TabsList className="mb-6 h-auto max-w-full flex-wrap"><TabsTrigger value="telegram" className="whitespace-normal">Gerenciar Telegram</TabsTrigger><TabsTrigger value="facebook" className="whitespace-normal">Gerenciar Página do Facebook</TabsTrigger><TabsTrigger value="chatbot" className="whitespace-normal">Chatbot &amp; Leads</TabsTrigger></TabsList><TabsContent value="telegram"><TelegramQueue /></TabsContent><TabsContent value="facebook"><FacebookQueue /></TabsContent><TabsContent value="chatbot">{connectionError && <p role="alert" className="mb-4 text-sm text-destructive">A conexão não foi concluída ou expirou. Tente conectar novamente e confira as permissões do aplicativo Meta.</p>}<ChatbotLeads /></TabsContent></Tabs>;
}
