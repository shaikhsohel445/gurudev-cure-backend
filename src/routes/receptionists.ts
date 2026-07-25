import { Hono } from 'hono';
import { Env } from '../types';

const receptionists = new Hono<{ Bindings: Env }>();

receptionists.get('/', async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT u.id, u.username, u.full_name, u.email, u.mobile, u.assigned_branch_id,
     u.is_active, u.created_at, b.name as branch_name
     FROM users u LEFT JOIN branches b ON u.assigned_branch_id = b.id
     WHERE u.role = 'receptionist' ORDER BY u.full_name`
  ).all();
  return c.json(rows.results);
});

receptionists.get('/:id', async (c) => {
  const id = c.req.param('id');
  const rec = await c.env.DB.prepare(
    `SELECT u.id, u.username, u.full_name, u.email, u.mobile, u.assigned_branch_id,
     u.is_active, u.created_at, b.name as branch_name
     FROM users u LEFT JOIN branches b ON u.assigned_branch_id = b.id
     WHERE u.id = ? AND u.role = 'receptionist'`
  ).bind(id).first();
  if (!rec) return c.json({ error: 'Receptionist not found' }, 404);
  return c.json(rec);
});

receptionists.put('/:id', async (c) => {
  const id = c.req.param('id');
  const data = await c.req.json();
  const fields: string[] = [];
  const values: any[] = [];

  if (data.full_name !== undefined) { fields.push('full_name = ?'); values.push(data.full_name); }
  if (data.email !== undefined) { fields.push('email = ?'); values.push(data.email); }
  if (data.mobile !== undefined) { fields.push('mobile = ?'); values.push(data.mobile); }
  if (data.assigned_branch_id !== undefined) { fields.push('assigned_branch_id = ?'); values.push(data.assigned_branch_id); }
  if (data.is_active !== undefined) { fields.push('is_active = ?'); values.push(data.is_active ? 1 : 0); }
  if (data.password) {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', encoder.encode(data.password), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(''));
    const hashed = Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');
    fields.push('password = ?'); values.push(hashed);
  }

  if (fields.length === 0) return c.json({ error: 'No fields to update' }, 400);
  fields.push("updated_at = datetime('now')");
  values.push(id);

  await c.env.DB.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).bind(...values).run();
  return c.json({ message: 'Receptionist updated' });
});

receptionists.post('/reset-password/:id', async (c) => {
  const id = c.req.param('id');
  const { password } = await c.req.json();
  if (!password) return c.json({ error: 'Password required' }, 400);

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(''));
  const hashed = Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');

  await c.env.DB.prepare("UPDATE users SET password = ?, updated_at = datetime('now') WHERE id = ?").bind(hashed, id).run();
  return c.json({ message: 'Password reset' });
});

export default receptionists;
