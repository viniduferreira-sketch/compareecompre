import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";

import { InstitutionalPage } from "@/components/marketplace/InstitutionalPage";
import { Button } from "@/components/ui/button";
import { confirmProductPriceAlert } from "@/lib/product-price-alerts.functions";

export const Route = createFileRoute("/alerta/confirmar")({
  staticData: { sitemap: false },
  validateSearch: (search) => z.object({ token: z.string().max(100).optional().catch(undefined) }).parse(search),
  head: () => ({ meta: [
    { title: "Confirme seu alerta de preço | Compare e Compre" },
    { name: "description", content: "Ative o alerta de queda de preço que você pediu no Compare e Compre." },
    { name: "robots", content: "noindex, nofollow" },
    { property: "og:title", content: "Confirme seu alerta de preço | Compare e Compre" },
    { property: "og:description", content: "Ative o aviso por e-mail quando o preço do produto cair 5% ou mais." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ConfirmAlertPage,
});

type State = { kind: "idle" } | { kind: "pending" } | { kind: "confirmed"; productId: string; productTitle: string } | { kind: "invalid" } | { kind: "error" };

function ConfirmAlertPage() {
  const { token } = Route.useSearch();
  const [state, setState] = useState<State>({ kind: "idle" });
  const validToken = typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);

  const confirm = async () => {
    if (!validToken || state.kind === "pending") return;
    setState({ kind: "pending" });
    try {
      const result = await confirmProductPriceAlert({ data: { token } });
      setState(result.status === "confirmed" ? { kind: "confirmed", productId: result.productId, productTitle: result.productTitle } : { kind: "invalid" });
    } catch {
      setState({ kind: "error" });
    }
  };

  return (
    <InstitutionalPage title="Confirme seu alerta de preço" description="O aviso por e-mail só começa a valer depois da confirmação.">
      <section>
        {state.kind === "confirmed" ? (
          <div role="status" className="space-y-3">
            <p>Alerta confirmado! Vamos avisar por e-mail quando o preço de <strong>{state.productTitle}</strong> cair 5% ou mais.</p>
            <Link to="/produto/$id" params={{ id: state.productId }} className="font-semibold text-primary underline underline-offset-4">Voltar ao produto</Link>
          </div>
        ) : !validToken || state.kind === "invalid" ? (
          <p role="alert">Este link de confirmação é inválido ou expirou (os pedidos não confirmados são apagados em 7 dias). Peça o alerta novamente na página do produto.</p>
        ) : (
          <div className="space-y-3">
            <p>Clique no botão abaixo para ativar o alerta que você pediu.</p>
            {state.kind === "error" && <p role="alert" className="text-destructive">Não foi possível confirmar agora. Tente novamente.</p>}
            <Button onClick={confirm} disabled={state.kind === "pending"}>{state.kind === "pending" ? "Confirmando..." : "Confirmar alerta"}</Button>
          </div>
        )}
      </section>
    </InstitutionalPage>
  );
}
