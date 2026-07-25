import { Hono } from 'hono';
import { Env } from '../types';

const tokens = new Hono<{ Bindings: Env }>();

tokens.get('/', async (c) => {
  const today = new Date().toISOString().split('T')[0];
  const { status } = c.req.query();
  let query = `SELECT t.*, p.full_name as patient_name, p.patient_id as patient_code, p.id as numeric_patient_id, b.name as branch_name
               FROM tokens t JOIN patients p ON t.patient_id = p.id
               LEFT JOIN branches b ON t.branch_id = b.id
               WHERE DATE(t.created_at) = ?`;
  const params: any[] = [today];
  if (status) { query += ' AND t.status = ?'; params.push(status); }
  query += ' ORDER BY t.token_number DESC';
  const rows = await c.env.DB.prepare(query).bind(...params).all();
  return c.json(rows.results);
});

tokens.post('/', async (c) => {
  const data = await c.req.json();
  const today = new Date().toISOString().split('T')[0];
  const last = await c.env.DB.prepare(
    "SELECT MAX(token_number) as last_num FROM tokens WHERE DATE(created_at) = ?"
  ).bind(today).first();
  const nextToken = ((last as any)?.last_num || 0) + 1;

  const result = await c.env.DB.prepare(
    'INSERT INTO tokens (patient_id, branch_id, token_number, status) VALUES (?, ?, ?, ?)'
  ).bind(data.patient_id, data.branch_id || null, nextToken, 'waiting').run();

  return c.json({ message: 'Token generated', id: result.meta.last_row_id, token_number: nextToken }, 201);
});

tokens.put('/:id', async (c) => {
  const id = c.req.param('id');
  const { status } = await c.req.json();
  await c.env.DB.prepare('UPDATE tokens SET status = ? WHERE id = ?').bind(status, id).run();
  return c.json({ message: 'Token updated' });
});

export default tokens;
