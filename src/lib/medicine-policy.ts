import { decodeHTML } from 'entities';

/**
 * Medicines (with or without prescription) are never shown, indexed, searched or listed on the site.
 * Evidence: a dose (mg, mcg, UI), a pharmaceutical form (comprimidos, cápsulas, gotas, xarope, solução
 * oral/injetável...), a known active ingredient, or the store's own medicine category. Health devices
 * (massageador, termômetro, medidor de pressão...) stay listed.
 */
type Text = string | null | undefined;
export type MedicineInput = {
  title?: Text; grouped_title?: Text;
  merchant_category?: Text; category?: Text; product_type?: Text;
  category_path?: Text; category_name?: Text; merchant_category_path?: Text;
};

const normalize = (value: string) => decodeHTML(value).replace(/<[^>]*>/g, ' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/µ/g, 'u').replace(/[^a-z0-9.,/%]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Devices named first in the title are never medicines, whatever the category says. */
const DEVICE = /^(?:kit )?(?:massageador(?:es)?|pistolas? de massagem|poltronas? de massagem|almofadas? (?:massageadoras?|termicas?)|termometros?|oximetros?|aparelhos?|medidor(?:es)?|monitor(?:es)?|nebulizador(?:es)?|inalador(?:es)? (?:ultrassonico|nebulizador|compressor)|glicosimetros?|balancas?|bolsas? (?:termicas?|de gel|de agua quente)|tiras?|lancetas?|lancetador(?:es)?|cadeiras?|andador(?:es)?|muletas?|bengalas?|meias? de compressao|colar cervical|tipoias?|joelheiras?|tornozeleiras?|cintas?|estimulador(?:es)?|eletroestimulador(?:es)?|aspirador(?:es)? nasal|umidificador(?:es)?|purificador(?:es)?|escovas?|irrigador(?:es)?|seringas? dosadoras?|copos? dosadores?)\b/;

const DOSE = /\b\d+(?:[.,]\d+)*\s?(?:mg|mcg|ug)(?:\s?\/\s?(?:ml|g|gota|dose))?\b|\b\d+(?:[.,]\d+)*\s?ui(?:\s?\/\s?(?:ml|g|gota))?\b/;
const FORM_COUNT = /\b\d+\s?(?:comprimidos?|comp|cpr|caps|cps|capsulas?|drageas?|ovulos?|supositorios?)\b|\b(?:comprimidos?|capsulas?|drageas?)\s?(?:com|c\/)?\s?\d+\b/;
const FORM = /\b(?:comprimidos? (?:revestidos?|mastigaveis|efervescentes?|sublinguais?|orodispersiveis|de liberacao)|capsulas? (?:duras?|moles?|gelatinosas?|vegetais?)|drageas?|xaropes?|elixir (?:pediatrico|oral)|solucao (?:oral|injetavel|dermatologica|capilar|nasal|oftalmica|otologica|otica|topica|gotas)|suspensao (?:oral|injetavel)|gotas? (?:orais?|oftalmicas?|nasais?|pediatricas?)|gotas \d+\s?ml|\d+\s?ml gotas|colirios?|cremes? (?:dermatologicos?|ginecologicos?|vaginal|vaginais)|pomadas? (?:dermatologicas?|oftalmicas?|vaginal)|gel (?:dermatologico|ginecologico|vaginal)|emulgel|injetavel|injetaveis|ampolas? (?:de \d+\s?ml )?injetave(?:l|is)|ovulos? vaginais?|spray nasal|envelopes? de \d+\s?g|soro fisiologico)\b/;
/** Weaker evidence, checked only after food/drink look-alikes are ruled out. */
const SOFT_FORM = /\b(?:em (?:capsulas|comprimidos|gotas|drageas)|generico)\b/;
const ACTIVE = /\b(?:dipirona|paracetamol|ibuprofeno|nimesulida|diclofenaco|cetoprofeno|naproxeno|omeprazol|pantoprazol|losartana|amoxicilina|azitromicina|cefalexina|loratadina|desloratadina|dexclorfeniramina|prednisolona|dexametasona|betametasona|mometasona|clobetasol|cetoconazol|miconazol|nistatina|fluconazol|sildenafila|tadalafila|finasterida|minoxidil|testosterona|estradiol|levotiroxina|metformina|sinvastatina|atorvastatina|rosuvastatina|pregabalina|trazodona|sertralina|fluoxetina|escitalopram|clonazepam|zolpidem|lisdexanfetamina|metilfenidato|dorflex|neosaldina|buscopan|tylenol|advil|novalgina|benegrip|cimegripe|resfenol|eno|estomazil|engov|epocler|dramin|plasil|luftal|imosec|tandene|selozok|durateston|cataflam|cataflampro|nebacetin|minancora|proctosan|trok|histamin|micotiazol|adeforte)\b/;
/** The store's own medicine section (not the generic "pharmacy" retail sector label used for cosmetics). */
const MEDICINE_CATEGORY = /\b(?:medicines?|medicamentos?|remedios?|medicamentos? isentos|otc|mip)\b/;
/** Coffee capsules, syrups for drinks and similar food or hair products that share pharmaceutical words. */
const NOT_MEDICINE = /\b(?:cafe|cafes|nespresso|dolce gusto|tres coracoes|cha|chas|capsulas? de (?:cafe|cha)|groselha|bordo|maple|monin|drinks?|coqueteis|barista|capilar(?:es)? (?!solucao)|racao|pet|caes|gatos)\b/;

export function isMedicine(input: MedicineInput): boolean {
  const title = normalize(input.grouped_title || input.title || '');
  if (!title || DEVICE.test(title)) return false;
  const categories = [input.merchant_category, input.category, input.product_type, input.category_path, input.category_name, input.merchant_category_path]
    .filter((value): value is string => Boolean(value?.trim())).map(normalize).join(' | ');
  if (MEDICINE_CATEGORY.test(categories)) return true;
  if (ACTIVE.test(title) || FORM.test(title)) return true;
  if (NOT_MEDICINE.test(title)) return false;
  return DOSE.test(title) || FORM_COUNT.test(title) || (SOFT_FORM.test(title) && (DOSE.test(title) || /\b(?:suplementos?|vitamin|vitaminas?|melatonina|zinco|magnesio|ferro|calcio|omega|colageno)\b/.test(title)));
}
