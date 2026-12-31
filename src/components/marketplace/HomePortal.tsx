import { Link } from "@tanstack/react-router";
import { BadgeCheck, LineChart, Scale } from "lucide-react";

/**
 * Editorial blocks of the home page (portal layout): our own text first, so the page explains what the site does
 * and how it checks prices before any product rail. Facts only: every claim here matches /como-comparamos.
 */
export function HomeIntro() {
  return (
    <p className="mx-auto mt-2 max-w-7xl px-4 text-sm leading-6 text-muted-foreground sm:px-6 md:text-base lg:px-8">
      O Compare e Compre registra todos os dias os preços das lojas parceiras e mostra se uma promoção é de verdade.
      Antes de comprar, veja o histórico do produto, compare o mesmo item em outras lojas e leia nossos guias.
    </p>
  );
}

const METHOD = [
  {
    icon: LineChart,
    title: "Histórico de preço próprio",
    text: "Guardamos o preço de cada oferta todos os dias. Na página do produto você vê o menor, o maior e a média registrados.",
  },
  {
    icon: BadgeCheck,
    title: "Selo Desconto real",
    text: "Com 7 dias ou mais de histórico, marcamos quando o preço está abaixo da média e quando o \"de\" da loja nunca existiu.",
  },
  {
    icon: Scale,
    title: "Mesmo produto, várias lojas",
    text: "Juntamos o mesmo modelo de lojas diferentes pelo código de barras ou pela ficha técnica, nunca só pelo nome.",
  },
];

export function HomeMethod() {
  return (
    <section aria-labelledby="home-method" className="mx-auto max-w-7xl px-5 py-8 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-primary">Como verificamos</p>
          <h2 id="home-method" className="mt-1 font-display text-xl font-extrabold text-ink md:text-2xl">Promoção boa se prova com histórico</h2>
        </div>
        <Link to="/como-comparamos" className="text-sm font-semibold text-primary underline-offset-4 hover:underline">Veja o método completo</Link>
      </div>
      <ul className="mt-5 grid gap-4 md:grid-cols-3">
        {METHOD.map(({ icon: Icon, title, text }) => (
          <li key={title} className="rounded-[14px] border border-border bg-card p-5 shadow-card">
            <Icon className="size-6 text-primary" aria-hidden="true" />
            <h3 className="mt-3 font-display text-base font-bold text-foreground">{title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
