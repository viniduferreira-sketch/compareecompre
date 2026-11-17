import { SITE_CATEGORIES } from './storefront-mix';

/**
 * Site departments: the original store categories plus departments created for product groups that do
 * not belong in any of them. A department exists only with at least 100 listed products or at least two
 * types with 10 or more products (checked by the taxonomy report before adding one here).
 */
export const NEW_DEPARTMENTS = ['Brinquedos', 'Automotivo', 'Ferramentas e Construção', 'Livros e Papelaria', 'Alimentos e Bebidas', 'Saúde'] as const;
export const DEPARTMENTS = [...SITE_CATEGORIES, ...NEW_DEPARTMENTS] as const;
export type Department = (typeof DEPARTMENTS)[number];
export const isDepartment = (value: string | null | undefined): value is Department => DEPARTMENTS.includes(value as Department);
