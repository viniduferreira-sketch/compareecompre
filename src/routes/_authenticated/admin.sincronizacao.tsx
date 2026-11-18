import { createFileRoute } from "@tanstack/react-router";
import { adminHead } from "@/components/admin/admin-shared";
import { AdminOperations } from "@/components/admin/AdminOperations";
import { ImportHistory } from "@/components/admin/ImportHistory";
import { AttributeLossSummary } from "@/components/admin/AttributeLossSummary";
import { MlPilotControl } from "@/components/admin/MlPilotControl";
import { MlPilotExpansion } from "@/components/admin/MlPilotExpansion";
export const Route = createFileRoute("/_authenticated/admin/sincronizacao")({ staticData: { sitemap: false }, head: () => adminHead("Sincronização", "Atualizações de parceiros e histórico com motivos de descarte."), component: () => <><AdminOperations section="sync" /><MlPilotControl /><MlPilotExpansion /><AttributeLossSummary /><ImportHistory /></> });
