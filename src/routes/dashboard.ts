import { Hono } from 'hono';
import { Env, JWTPayload } from '../types';

const dashboard = new Hono<{ Bindings: Env }>();

dashboard.get('/', async (c) => {
  const today = new Date().toISOString().split('T')[0];

  const [totalPatients, newPatients, todayRevenue, recentPatients, todayPrescriptions, todayTokens, waitingTokens] = await Promise.all([
    c.env.DB.prepare('SELECT COUNT(*) as count FROM patients').first(),
    c.env.DB.prepare("SELECT COUNT(*) as count FROM patients WHERE DATE(created_at) = ?").bind(today).first(),
    c.env.DB.prepare("SELECT COALESCE(SUM(total_amount), 0) as total FROM fees WHERE DATE(created_at) = ?").bind(today).first(),
    c.env.DB.prepare('SELECT id, patient_id, full_name, mobile, created_at FROM patients ORDER BY created_at DESC LIMIT 10').all(),
    c.env.DB.prepare("SELECT COUNT(*) as count FROM prescriptions WHERE DATE(created_at) = ?").bind(today).first(),
    c.env.DB.prepare("SELECT COUNT(*) as count FROM tokens WHERE DATE(created_at) = ?").bind(today).first(),
    c.env.DB.prepare("SELECT COUNT(*) as count FROM tokens WHERE DATE(created_at) = ? AND status = 'waiting'").bind(today).first(),
  ]);

  return c.json({
    total_patients: (totalPatients as any)?.count || 0,
    new_patients: (newPatients as any)?.count || 0,
    today_revenue: (todayRevenue as any)?.total || 0,
    recent_patients: recentPatients?.results || [],
    today_prescriptions: (todayPrescriptions as any)?.count || 0,
    today_tokens: (todayTokens as any)?.count || 0,
    waiting_tokens: (waitingTokens as any)?.count || 0,
  });
});

dashboard.get('/reports', async (c) => {
  const { type, from_date, to_date } = c.req.query();
  const today = new Date().toISOString().split('T')[0];
  const start = from_date || today;
  const end = to_date || today;

  if (type === 'daily_patients' || !type) {
    const rows = await c.env.DB.prepare(
      `SELECT DATE(created_at) as date, COUNT(*) as count
       FROM patients WHERE DATE(created_at) BETWEEN ? AND ?
       GROUP BY DATE(created_at) ORDER BY date DESC`
    ).bind(start, end).all();
    return c.json(rows.results);
  }

  if (type === 'revenue') {
    const rows = await c.env.DB.prepare(
      `SELECT DATE(created_at) as date, SUM(total_amount) as total,
       payment_method, COUNT(*) as transactions
       FROM fees WHERE DATE(created_at) BETWEEN ? AND ?
       GROUP BY DATE(created_at), payment_method ORDER BY date DESC`
    ).bind(start, end).all();
    return c.json(rows.results);
  }

  if (type === 'new_vs_returning') {
    const rows = await c.env.DB.prepare(
      `SELECT DATE(created_at) as date,
       SUM(CASE WHEN is_returning = 0 THEN 1 ELSE 0 END) as new_patients,
       SUM(CASE WHEN is_returning = 1 THEN 1 ELSE 0 END) as returning_patients
       FROM patients WHERE DATE(created_at) BETWEEN ? AND ?
       GROUP BY DATE(created_at) ORDER BY date DESC`
    ).bind(start, end).all();
    return c.json(rows.results);
  }

  return c.json({ error: 'Unknown report type' }, 400);
});

export default dashboard;
