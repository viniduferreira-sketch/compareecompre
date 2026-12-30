import { Button } from '@/components/ui/button';

/** The "not found" page shared by categories, subcategories and products. */
export function PageNotFound({ message }: { message: string }) {
  return <main className="mx-auto max-w-3xl px-5 py-20"><h1 className="text-2xl font-bold">Página não encontrada</h1><p className="mt-3 text-muted-foreground">{message}</p><Button asChild className="mt-5"><a href="/">Voltar ao início</a></Button></main>;
}
