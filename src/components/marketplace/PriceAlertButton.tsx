import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { BellRing, Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { productPriceAlertSchema } from "@/lib/product-price-alerts";
import { createProductPriceAlert } from "@/lib/product-price-alerts.functions";

export function PriceAlertButton({ productId, title, className }: { productId: string; title: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    const validated = productPriceAlertSchema.safeParse({ email, consent, productId });
    if (!validated.success) { setError("Informe um e-mail válido e marque a caixa de aceite."); return; }
    setPending(true); setError(null);
    try {
      const result = await createProductPriceAlert({ data: { email, consent: true, productId } });
      if (result.success) setDone(true); else setError(result.error ?? "Não foi possível criar o alerta agora.");
    } catch {
      setError("Não foi possível criar o alerta agora. Tente novamente.");
    } finally { setPending(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => { setOpen(value); if (!value) { setDone(false); setError(null); } }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className={cn("h-8 rounded-full px-3 text-xs", className)}>
          <BellRing className="size-3.5" /> Avise-me quando o preço baixar
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Avise-me quando o preço baixar</DialogTitle>
          <DialogDescription>
            Enviamos um e-mail com o link do produto quando o preço de “{title}” cair 5% ou mais em relação ao preço de hoje.
          </DialogDescription>
        </DialogHeader>
        {done ? (
          <p role="status" className="flex items-start gap-2 text-sm text-foreground">
            <Check className="mt-0.5 size-4 shrink-0 text-savings" /> Enviamos um e-mail para confirmar. Clique no botão do e-mail para ativar o alerta; sem confirmação, o pedido é apagado em 7 dias.
          </p>
        ) : (
          <form onSubmit={submit} className="space-y-3" noValidate={false}>
            <label htmlFor="product-alert-email" className="text-sm font-medium">Seu e-mail</label>
            <Input id="product-alert-email" type="email" required autoComplete="email" value={email} disabled={pending} onChange={(event) => setEmail(event.target.value)} placeholder="voce@exemplo.com" />
            <div className="flex items-start gap-2">
              <input
                id="product-alert-consent"
                type="checkbox"
                required
                checked={consent}
                disabled={pending}
                onChange={(event) => setConsent(event.target.checked)}
                className="mt-0.5 size-4 shrink-0 cursor-pointer accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed"
              />
              <label htmlFor="product-alert-consent" className="text-xs leading-5 text-muted-foreground">
                Concordo em receber e-mails de alerta de preço deste produto e aceito a{" "}
                <Link to="/politica-de-privacidade" className="font-semibold text-primary underline underline-offset-2">Política de Privacidade</Link>
              </label>
            </div>
            {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={pending || !consent}>{pending ? "Criando alerta..." : "Criar alerta"}</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
