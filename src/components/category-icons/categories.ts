import { Headphones, Shirt, Armchair, Smartphone, Gamepad2, Droplets, Volleyball, ToyBrick, Car, Wrench, BookOpen, UtensilsCrossed, type LucideIcon } from "lucide-react";
import type { CategoryBlobColor } from "./CategoryBlob";
import {categorySlug} from '@/lib/category-pages';

export type CategoryIconComponent = LucideIcon;

// Only user-supplied category assets belong here. Uploaded media use asset pointers.
const categoryImages = import.meta.glob<string>("/src/assets/categorias/*.{png,webp}", { eager: true, query: "?url", import: "default" });
const categoryPointers = import.meta.glob<{ url: string }>("/src/assets/categorias/*.{png,webp}.asset.json", { eager: true, import: "default" });
const publicImages = import.meta.glob<string>("/public/categorias/*.{png,webp}", { eager: true, query: "?url", import: "default" });

export function imageFor(slug: string): string | undefined {
  const extensions = ["png", "webp"];
  for (const extension of extensions) {
    const url = categoryPointers[`/src/assets/categorias/${slug}.${extension}.asset.json`]?.url;
    if (url) return url;
  }
  for (const extension of extensions) {
    const url = categoryImages[`/src/assets/categorias/${slug}.${extension}`] ?? publicImages[`/public/categorias/${slug}.${extension}`];
    if (url) return url;
  }
  return undefined;
}

/** Home "Atalhos para economizar" keeps its original public/categorias artwork; new department art is for menus and banners only. */
function homeImageFor(slug: string): string | undefined {
  for (const extension of ["png", "webp"]) {
    const url = publicImages[`/public/categorias/${slug}.${extension}`];
    if (url) return url;
  }
  return undefined;
}

export interface CategoryItem {
  name: string;
  slug: string;
  term: string;
  icon?: CategoryIconComponent;
  imageSrc?: string | undefined;
  imageAlt: string;
  blobColor: CategoryBlobColor;
  blobVariant: 1 | 2 | 3;
}

export const CATEGORY_ITEMS: CategoryItem[] = ([
  { name: "Eletrônicos", slug: "eletronicos", term: "Eletrônicos", icon: Headphones, imageSrc: homeImageFor("eletronicos"), imageAlt: "TV Smart 40 polegadas", blobColor: "electronics", blobVariant: 1 },
  { name: "Moda", slug: "moda", term: "Moda", icon: Shirt, imageSrc: homeImageFor("moda"), imageAlt: "Tênis ou jaqueta da categoria Moda", blobColor: "fashion", blobVariant: 2 },
  { name: "Casa", slug: "casa", term: "Casa", icon: Armchair, imageSrc: homeImageFor("casa"), imageAlt: "Sofá cinza com planta e luminária", blobColor: "home", blobVariant: 3 },
  { name: "Celulares", slug: "celulares", term: "Celulares", icon: Smartphone, imageSrc: homeImageFor("celulares"), imageAlt: "Smartphone moderno", blobColor: "phones", blobVariant: 2 },
  { name: "Games", slug: "games", term: "Games", icon: Gamepad2, imageSrc: homeImageFor("games"), imageAlt: "Controle de videogame", blobColor: "games", blobVariant: 1 },
  { name: "Beleza", slug: "beleza", term: "Beleza", icon: Droplets, imageSrc: homeImageFor("beleza"), imageAlt: "Perfume ou kit de skincare", blobColor: "beauty", blobVariant: 3 },
  { name: "Esportes", slug: "esportes", term: "Esportes", icon: Volleyball, imageSrc: homeImageFor("esportes"), imageAlt: "Bicicleta, raquete e óculos esportivos", blobColor: "sports", blobVariant: 2 },
  { name: "Brinquedos", slug: "brinquedos", term: "Brinquedos", icon: ToyBrick, imageSrc: homeImageFor("brinquedos"), imageAlt: "Blocos de montar, urso de pelúcia e carrinho", blobColor: "toys", blobVariant: 3 },
  { name: "Automotivo", slug: "automotivo", term: "Automotivo", icon: Car, imageSrc: homeImageFor("automotivo"), imageAlt: "Capacete de moto e pneu", blobColor: "automotive", blobVariant: 1 },
  { name: "Ferramentas e Construção", slug: "ferramentas-e-construcao", term: "Ferramentas e Construção", icon: Wrench, imageSrc: homeImageFor("ferramentas-e-construcao"), imageAlt: "Furadeira, trena e martelo", blobColor: "tools", blobVariant: 2 },
  { name: "Livros e Papelaria", slug: "livros-e-papelaria", term: "Livros e Papelaria", icon: BookOpen, imageSrc: homeImageFor("livros-e-papelaria"), imageAlt: "Livros, caderno e lápis de cor", blobColor: "books", blobVariant: 3 },
  { name: "Alimentos e Bebidas", slug: "alimentos-e-bebidas", term: "Alimentos e Bebidas", icon: UtensilsCrossed, imageSrc: homeImageFor("alimentos-e-bebidas"), imageAlt: "Azeite, mel, macarrão e garrafa de vinho", blobColor: "food", blobVariant: 1 },
] satisfies CategoryItem[]).map(item=>({...item,slug:categorySlug(item.name)}));
