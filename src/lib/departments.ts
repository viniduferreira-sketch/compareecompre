import { SITE_CATEGORIES } from './storefront-mix';

/**
 * Site departments: the original store categories plus departments created for product groups that do
 * not belong in any of them. A department exists only with at least 100 listed products or at least two
 * types with 10 or more products (checked by the taxonomy report before adding one here).
 */
export const NEW_DEPARTMENTS = ['Brinquedos', 'Automotivo', 'Ferramentas e Construção', 'Livros e Papelaria', 'Alimentos e Bebidas'] as const;
/** Departments merged into another one: their old addresses redirect permanently (slug → slug). */
export const RETIRED_DEPARTMENT_SLUGS: Readonly<Record<string, string>> = { saude: 'beleza' };
export const DEPARTMENTS = [...SITE_CATEGORIES, ...NEW_DEPARTMENTS] as const;
/** Display names that differ from the stored department value (the stored value and the URL slug stay the same). */
export const DEPARTMENT_LABELS: Readonly<Record<string, string>> = { Beleza: 'Beleza e Saúde' };
export const departmentLabel = (name: string) => DEPARTMENT_LABELS[name] ?? name;
export type Department = (typeof DEPARTMENTS)[number];
export const isDepartment = (value: string | null | undefined): value is Department => DEPARTMENTS.includes(value as Department);
