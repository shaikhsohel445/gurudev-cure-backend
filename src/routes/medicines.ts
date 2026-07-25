import { Hono } from 'hono';
import { Env } from '../types';

const medicines = new Hono<{ Bindings: Env }>();

medicines.get('/', async (c) => {
  const { search, category, page = '1', limit = '20' } = c.req.query();
  const offset = (parseInt(page) - 1) * parseInt(limit);
  let query = 'SELECT * FROM medicines WHERE 1=1';
  let countQuery = 'SELECT COUNT(*) as total FROM medicines WHERE 1=1';
  const params: any[] = [];
  const countParams: any[] = [];

  if (search) {
    const clause = ' AND (medicine_name LIKE ? OR generic_name LIKE ? OR category LIKE ?)';
    query += clause; countQuery += clause;
    const s = `%${search}%`;
    params.push(s, s, s); countParams.push(s, s, s);
  }
  if (category) {
    const clause = ' AND category = ?';
    query += clause; countQuery += clause;
    params.push(category); countParams.push(category);
  }

  query += ' ORDER BY medicine_name ASC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), offset);

  const [rows, count] = await Promise.all([
    c.env.DB.prepare(query).bind(...params).all(),
    c.env.DB.prepare(countQuery).bind(...countParams).first(),
  ]);

  return c.json({ medicines: rows.results, total: (count as any)?.total || 0 });
});

medicines.get('/:id', async (c) => {
  const id = c.req.param('id');
  const medicine = await c.env.DB.prepare('SELECT * FROM medicines WHERE id = ?').bind(id).first();
  if (!medicine) return c.json({ error: 'Medicine not found' }, 404);
  return c.json(medicine);
});

medicines.post('/', async (c) => {
  const data = await c.req.json();
  const result = await c.env.DB.prepare(
    `INSERT INTO medicines (medicine_name, generic_name, brand_name, manufacturer, category,
     composition, strength, uses, side_effects, contraindications, storage_instructions, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    data.medicine_name, data.generic_name || null, data.brand_name || null,
    data.manufacturer || null, data.category || null, data.composition || null,
    data.strength || null, data.uses || null, data.side_effects || null,
    data.contraindications || null, data.storage_instructions || null, data.notes || null
  ).run();
  return c.json({ message: 'Medicine added', id: result.meta.last_row_id }, 201);
});

medicines.put('/:id', async (c) => {
  const id = c.req.param('id');
  const data = await c.req.json();
  await c.env.DB.prepare(
    `UPDATE medicines SET medicine_name=?, generic_name=?, brand_name=?, manufacturer=?, category=?,
     composition=?, strength=?, uses=?, side_effects=?, contraindications=?, storage_instructions=?, notes=?,
     updated_at=datetime('now') WHERE id=?`
  ).bind(
    data.medicine_name, data.generic_name || null, data.brand_name || null,
    data.manufacturer || null, data.category || null, data.composition || null,
    data.strength || null, data.uses || null, data.side_effects || null,
    data.contraindications || null, data.storage_instructions || null, data.notes || null, id
  ).run();
  return c.json({ message: 'Medicine updated' });
});

medicines.delete('/:id', async (c) => {
  const id = c.req.param('id');
  await c.env.DB.prepare('DELETE FROM medicines WHERE id = ?').bind(id).run();
  return c.json({ message: 'Medicine deleted' });
});

export default medicines;
