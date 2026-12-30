import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Execute the exact production migration in an isolated PostgreSQL instance.
// No credentials, real rows, messages or scheduled posts are used.
const migration = readFileSync(new URL('../../drizzle/migrations/0093_selected_security_visibility_and_audit.sql', import.meta.url), 'utf8');
let db: PGlite;
const admin = '00000000-0000-0000-0000-000000000001';
const other = '00000000-0000-0000-0000-000000000002';
const forged = '2000-01-01T00:00:00Z';

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT current_setting('test.role',true) $$;
    CREATE FUNCTION public.caller_is_admin() RETURNS boolean LANGUAGE sql AS $$ SELECT auth.uid() = '${admin}'::uuid $$;
    GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role;
    CREATE TABLE partner_catalog(object_id text PRIMARY KEY, record jsonb NOT NULL);
    CREATE TABLE product_price_history(object_id text, price numeric);
    CREATE TABLE price_drops_cache(object_id text, current_price numeric);
    CREATE TABLE partner_stores(network text,external_id text,merchant_name text,display_enabled boolean);
    CREATE TABLE partner_coupons(id text,source text,merchant_id text,store text,status text,starts_at timestamptz,expires_at timestamptz);
    CREATE TABLE blog_comments(id int PRIMARY KEY,status text,content text,admin_reply text,approved_at timestamptz,admin_replied_at timestamptz);
    CREATE TABLE page_editorials(id int PRIMARY KEY,content_md text,updated_at timestamptz);
    CREATE TABLE ml_pilot_departments(department text PRIMARY KEY,state text,approved_at timestamptz,approved_by uuid);
    CREATE TABLE facebook_posts(id int PRIMARY KEY,status text,scheduled_at timestamptz);
    GRANT SELECT ON partner_catalog,product_price_history,price_drops_cache,partner_coupons TO anon,authenticated;
    GRANT SELECT(content,approved_at) ON blog_comments TO anon;
    GRANT SELECT,UPDATE,INSERT ON blog_comments,page_editorials,ml_pilot_departments,facebook_posts TO authenticated;
    ALTER TABLE partner_catalog ENABLE ROW LEVEL SECURITY;
    ALTER TABLE product_price_history ENABLE ROW LEVEL SECURITY;
    ALTER TABLE price_drops_cache ENABLE ROW LEVEL SECURITY;
    ALTER TABLE partner_coupons ENABLE ROW LEVEL SECURITY;
    CREATE POLICY active_catalog_read ON partner_catalog FOR SELECT TO anon,authenticated USING(true);
    CREATE POLICY "Public real price observations" ON product_price_history FOR SELECT TO anon,authenticated USING(true);
    CREATE POLICY "Quedas de preço são públicas" ON price_drops_cache FOR SELECT TO anon,authenticated USING(true);
    CREATE POLICY active_coupon_read ON partner_coupons FOR SELECT TO anon,authenticated USING(true);
  `);
  await db.exec(migration);
  await db.exec(`
    INSERT INTO partner_catalog VALUES
      ('visible','{"status":"active"}'),
      ('hidden','{"status":"active","site_hidden":true}'),
      ('pending','{"status":"active","price_review_status":"pending"}'),
      ('rejected','{"status":"active","quality_status":"rejected"}'),
      ('medicine','{"status":"active","medicine":true}'),
      ('unavailable','{"status":"unavailable"}');
    INSERT INTO product_price_history SELECT object_id,100 FROM partner_catalog;
    INSERT INTO price_drops_cache SELECT object_id,80 FROM partner_catalog;
    INSERT INTO partner_stores VALUES('test','1','Hidden store',false),('test','2','Visible store',true);
    INSERT INTO partner_coupons VALUES
      ('hidden-id','test','1','Different name','active',null,null),
      ('hidden-name','test','x','Hidden store','active',null,null),
      ('visible','test','2','Visible store','active',null,null),
      ('expired','test','2','Visible store','active',null,'2000-01-01'),
      ('future','test','2','Visible store','active','2100-01-01',null);
    INSERT INTO blog_comments VALUES(1,'pending','Test',null,null,null);
    INSERT INTO page_editorials VALUES(1,'Initial text','${forged}');
    INSERT INTO ml_pilot_departments VALUES('trial','trial',null,null),('gate','gate',null,null);
    INSERT INTO facebook_posts VALUES(1,'agendado',now()+interval '1 day');
    SET test.uid='${admin}'; SET test.role='authenticated';
  `);
}, 30000);
afterAll(async () => { await db?.close(); });

async function asAnon<T>(operation: () => Promise<T>): Promise<T> {
  await db.exec('SET ROLE anon');
  try { return await operation(); } finally { await db.exec('RESET ROLE'); }
}
async function asAdmin<T>(operation: () => Promise<T>): Promise<T> {
  await db.exec('SET ROLE authenticated');
  try { return await operation(); } finally { await db.exec('RESET ROLE'); }
}

describe('selected database security rules', () => {
  it('direct public catalog reads omit hidden, rejected, pending, medicine and unavailable products', async () => {
    const result = await asAnon(() => db.query('SELECT object_id FROM partner_catalog'));
    expect(result.rows).toEqual([{ object_id: 'visible' }]);
  });
  it('direct public price history reads require a visible parent', async () => {
    const result = await asAnon(() => db.query('SELECT object_id FROM product_price_history'));
    expect(result.rows).toEqual([{ object_id: 'visible' }]);
  });
  it('direct public price-drop reads require a visible parent', async () => {
    const result = await asAnon(() => db.query('SELECT object_id FROM price_drops_cache'));
    expect(result.rows).toEqual([{ object_id: 'visible' }]);
  });
  it('direct coupon reads reject disabled stores, future and expired coupons', async () => {
    const result = await asAnon(() => db.query('SELECT id FROM partner_coupons'));
    expect(result.rows).toEqual([{ id: 'visible' }]);
  });
  it('visitors cannot read internal comment approval dates but can still read content', async () => {
    await expect(asAnon(() => db.query('SELECT approved_at FROM blog_comments'))).rejects.toThrow(/permission denied/);
    expect((await asAnon(() => db.query('SELECT content FROM blog_comments'))).rows).toEqual([{ content: 'Test' }]);
  });
  it('comment approval and reply dates are stamped and cannot be rewritten', async () => {
    await asAdmin(() => db.exec(`UPDATE blog_comments SET status='approved',admin_reply='Reply',approved_at='${forged}',admin_replied_at='${forged}' WHERE id=1`));
    const before = (await db.query('SELECT approved_at,admin_replied_at FROM blog_comments WHERE id=1')).rows;
    expect(before[0]).not.toEqual({ approved_at: forged, admin_replied_at: forged });
    expect(Object.values(before[0] ?? {}).every(v => Date.parse(String(v)) > Date.parse(forged))).toBe(true);
    await asAdmin(() => db.exec(`UPDATE blog_comments SET approved_at='${forged}',admin_replied_at='${forged}' WHERE id=1`));
    expect((await db.query('SELECT approved_at,admin_replied_at FROM blog_comments WHERE id=1')).rows).toEqual(before);
    await asAdmin(() => db.exec('UPDATE blog_comments SET admin_reply=null WHERE id=1'));
    expect((await db.query('SELECT admin_replied_at FROM blog_comments WHERE id=1')).rows).toEqual([{ admin_replied_at: null }]);
  });
  it('editorial dates follow real changes, not admin-supplied timestamps', async () => {
    const original = (await db.query('SELECT updated_at FROM page_editorials WHERE id=1')).rows;
    await asAdmin(() => db.exec(`UPDATE page_editorials SET updated_at='${forged}' WHERE id=1`));
    expect((await db.query('SELECT updated_at FROM page_editorials WHERE id=1')).rows).toEqual(original);
    await asAdmin(() => db.exec(`UPDATE page_editorials SET content_md='Changed',updated_at='${forged}' WHERE id=1`));
    const changed = (await db.query<{ updated_at: string }>('SELECT updated_at FROM page_editorials WHERE id=1')).rows[0];
    expect(Date.parse(changed?.updated_at ?? '')).toBeGreaterThan(Date.parse(forged));
  });
  it('pilot approval requires trial and records the acting admin, preserving its attribution', async () => {
    await expect(asAdmin(() => db.exec(`UPDATE ml_pilot_departments SET state='approved' WHERE department='gate'`))).rejects.toThrow(/awaiting administrator/);
    await asAdmin(() => db.exec(`UPDATE ml_pilot_departments SET state='approved',approved_by='${other}',approved_at='${forged}' WHERE department='trial'`));
    const original = (await db.query<{ approved_by: string; approved_at: string }>('SELECT approved_by,approved_at FROM ml_pilot_departments WHERE department=\'trial\'')).rows;
    expect(original[0]?.['approved_by']).toBe(admin);
    expect(Date.parse(String(original[0]?.['approved_at']))).toBeGreaterThan(Date.parse(forged));
    await asAdmin(() => db.exec(`UPDATE ml_pilot_departments SET approved_by='${other}',approved_at='${forged}' WHERE department='trial'`));
    expect((await db.query('SELECT approved_by,approved_at FROM ml_pilot_departments WHERE department=\'trial\'')).rows).toEqual(original);
  });
  it('admin scheduling rejects past dates while cancellation and authorized immediate sending remain available', async () => {
    await expect(asAdmin(() => db.exec(`UPDATE facebook_posts SET scheduled_at='${forged}' WHERE id=1`))).rejects.toThrow(/future publication/);
    await expect(asAdmin(() => db.exec(`INSERT INTO facebook_posts VALUES(2,'agendado','${forged}')`))).rejects.toThrow(/future publication/);
    await asAdmin(() => db.exec(`UPDATE facebook_posts SET scheduled_at=now()+interval '2 days' WHERE id=1`));
    await asAdmin(() => db.exec(`UPDATE facebook_posts SET status='cancelado' WHERE id=1`));
    await db.exec(`SET test.role='service_role'; INSERT INTO facebook_posts VALUES(3,'agendado',now()); SET test.role='authenticated'`);
    expect((await db.query('SELECT id,status FROM facebook_posts ORDER BY id')).rows).toEqual([{ id: 1, status: 'cancelado' }, { id: 3, status: 'agendado' }]);
  });
});