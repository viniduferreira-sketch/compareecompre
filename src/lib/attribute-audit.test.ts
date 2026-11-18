import { describe, expect, it } from 'vitest';
import { ATTRIBUTES_VERSION } from './product-attributes';
import { countAttributeLoss, summarizeAttributeChecks } from './attribute-audit';

const tv = (objectID: string, present: string[], version = ATTRIBUTES_VERSION) => ({ objectID, title: objectID, department: 'Eletrônicos', site_type: 'Televisores', attributes_version: version, attr_present: present });

describe('attribute loss per import', () => {
  it('counts a product that had attributes and is written without any as lost', () => {
    const stored = new Map<string, Record<string, unknown>>([['a', { attr_present: ['attr_tela_tv'] }], ['b', { attr_present: [] }]]);
    const result = countAttributeLoss([tv('a', []), tv('b', []), tv('c', ['attr_tela_tv']), { objectID: 'd', department: 'Casa', site_type: 'Decoração' }], stored);
    expect(result).toMatchObject({ checked: 3, without_attributes: 2, lost: 1 });
  });
  it('a record written without the attribute fields at all counts as lost when the index had them', () => {
    const stored = new Map<string, Record<string, unknown>>([['a', { attr_present: ['attr_tela_tv'] }]]);
    expect(countAttributeLoss([{ objectID: 'a', department: 'Eletrônicos', site_type: 'Televisores' }], stored).lost).toBe(1);
  });
  it('warns when more than 5% of the latest import of a source lost attributes', () => {
    const now = Date.parse('2026-11-18T12:00:00Z');
    const rows = [
      { source: 'awin', import_id: 'x', checked: 100, without_attributes: 10, lost: 6, lost_examples: [], created_at: '2026-11-18T10:00:00Z' },
      { source: 'lomadee', import_id: 'y', checked: 100, without_attributes: 10, lost: 5, lost_examples: [], created_at: '2026-11-18T10:00:00Z' },
    ];
    const [awin, lomadee, ml] = summarizeAttributeChecks(rows, now);
    expect(awin?.alert).toBe(true);
    expect(lomadee?.alert).toBe(false);
    expect(ml?.latestAt).toBeNull();
  });
});
