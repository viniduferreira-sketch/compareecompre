import { PRODUCT_CATEGORIES } from './category-pages';
import { TYPE_RULES } from './product-taxonomy';
import { formatTypeParam } from './listing-search';

/** Header mega menu: departments in DEPARTMENTS order with the same taxonomy types the "Categoria" filter uses. */
export const MENU_VISIBLE_TYPES = 8;
export type MenuType = { name: string; href: string };
export type MenuDepartment = { name: string; label: string; slug: string; href: string; types: MenuType[] };

export const CATEGORY_MENU: readonly MenuDepartment[] = PRODUCT_CATEGORIES.map(category => {
  const names = [...new Set(TYPE_RULES.filter(rule => rule.department === category.name).map(rule => rule.name))];
  return {
    ...category,
    href: `/categoria/${category.slug}`,
    types: names.map(name => ({ name, href: `/categoria/${category.slug}?tipo=${formatTypeParam([{ department: category.name, type: name }], category.name)}` })),
  };
});
