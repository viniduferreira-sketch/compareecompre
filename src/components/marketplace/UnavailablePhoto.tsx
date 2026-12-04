import { Apple, BookOpen, Car, Dumbbell, Gamepad2, Home, Package, Shirt, Smartphone, Sparkles, ToyBrick, Tv, Wrench, type LucideIcon } from "lucide-react";

const ICONS: Array<[RegExp, LucideIcon]> = [
  [/eletr|tv|notebook|inform/i, Tv], [/celular|smartphone|telefon/i, Smartphone], [/moda|roupa|calçad|tênis|vest/i, Shirt],
  [/casa|eletrodom|cozinha|móve/i, Home], [/game|console|videogame/i, Gamepad2], [/beleza|saúde|perfum/i, Sparkles],
  [/esporte|fitness/i, Dumbbell], [/brinquedo/i, ToyBrick], [/automotiv|carro|moto/i, Car], [/ferrament|constru/i, Wrench],
  [/livro|papelaria/i, BookOpen], [/aliment|bebida/i, Apple],
];

/** Neutral stand-in for stores whose product photos are not authorized: department icon plus "Imagem indisponível". */
export function UnavailablePhoto({ department }: { department?: string | null | undefined }) {
  const Icon = ICONS.find(([pattern]) => department && pattern.test(department))?.[1] ?? Package;
  return (
    <span role="img" aria-label="Imagem indisponível" className="flex size-full flex-col items-center justify-center gap-2 rounded-md bg-muted text-muted-foreground">
      <Icon className="size-10" strokeWidth={1.5} aria-hidden />
      <span className="text-xs font-medium">Imagem indisponível</span>
    </span>
  );
}
