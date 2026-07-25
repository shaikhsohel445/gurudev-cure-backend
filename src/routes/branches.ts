import { Hono } from 'hono';
import { Env } from '../types';

const branches = new Hono<{ Bindings: Env }>();

branches.get('/', async (c) => {
  const rows = await c.env.DB.prepare('SELECT * FROM branches WHERE is_active = 1 ORDER BY name').all();
  return c.json(rows.results);
});

branches.get('/:id', async (c) => {
  const id = c.req.param('id');
  const branch = await c.env.DB.prepare('SELECT * FROM branches WHERE id = ?').bind(id).first();
  if (!branch) return c.json({ error: 'Branch not found' }, 404);
  return c.json(branch);
});

branches.post('/', async (c) => {
  const data = await c.req.json();
  const result = await c.env.DB.prepare(
    'INSERT INTO branches (name, address, contact_number, email, clinic_timing) VALUES (?, ?, ?, ?, ?)'
  ).bind(data.name, data.address || null, data.contact_number || null, data.email || null, data.clinic_timing || null).run();
  return c.json({ message: 'Branch created', id: result.meta.last_row_id }, 201);
});

branches.put('/:id', async (c) => {
  const id = c.req.param('id');
  const data = await c.req.json();
  await c.env.DB.prepare(
    `UPDATE branches SET name=?, address=?, contact_number=?, email=?, clinic_timing=?,
     updated_at=datetime('now') WHERE id=?`
  ).bind(data.name, data.address || null, data.contact_number || null, data.email || null, data.clinic_timing || null, id).run();
  return c.json({ message: 'Branch updated' });
});

branches.delete('/:id', async (c) => {
  const id = c.req.param('id');
  await c.env.DB.prepare('UPDATE branches SET is_active = 0 WHERE id = ?').bind(id).run();
  return c.json({ message: 'Branch deactivated' });
});

export default branches;
