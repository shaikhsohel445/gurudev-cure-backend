import { Hono } from 'hono';
import { Env } from '../types';

const fees = new Hono<{ Bindings: Env }>();

fees.get('/', async (c) => {
  const { patient_id, from_date, to_date, payment_method, page = '1', limit = '20' } = c.req.query();
  const offset = (parseInt(page) - 1) * parseInt(limit);
  let query = `SELECT f.*, p.full_name as patient_name, p.patient_id as patient_code,
               u.full_name as collected_by_name, b.name as branch_name
               FROM fees f
               JOIN patients p ON f.patient_id = p.id
               JOIN users u ON f.collected_by = u.id
               LEFT JOIN branches b ON f.branch_id = b.id WHERE 1=1`;
  let countQuery = 'SELECT COUNT(*) as total FROM fees f WHERE 1=1';
  const params: any[] = [];
  const countParams: any[] = [];

  if (patient_id) {
    const clause = ' AND f.patient_id = ?';
    query += clause; countQuery += clause;
    params.push(patient_id); countParams.push(patient_id);
  }
  if (from_date) {
    const clause = ' AND f.created_at >= ?';
    query += clause; countQuery += clause;
    params.push(from_date); countParams.push(from_date);
  }
  if (to_date) {
    const clause = ' AND f.created_at <= ?';
    query += clause; countQuery += clause;
    params.push(to_date + ' 23:59:59'); countParams.push(to_date + ' 23:59:59');
  }
  if (payment_method) {
    const clause = ' AND f.payment_method = ?';
    query += clause; countQuery += clause;
    params.push(payment_method); countParams.push(payment_method);
  }

  query += ' ORDER BY f.created_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), offset);

  const [rows, count] = await Promise.all([
    c.env.DB.prepare(query).bind(...params).all(),
    c.env.DB.prepare(countQuery).bind(...countParams).first(),
  ]);

  return c.json({ fees: rows.results, total: (count as any)?.total || 0 });
});

fees.get('/summary', async (c) => {
  const { date, from_date, to_date } = c.req.query();
  let query = `SELECT
    COUNT(*) as total_transactions,
    SUM(total_amount) as total_collected,
    SUM(CASE WHEN payment_method = 'cash' THEN total_amount ELSE 0 END) as cash,
    SUM(CASE WHEN payment_method = 'upi' THEN total_amount ELSE 0 END) as upi,
    SUM(CASE WHEN payment_method = 'card' THEN total_amount ELSE 0 END) as card,
    SUM(CASE WHEN payment_method = 'bank_transfer' THEN total_amount ELSE 0 END) as bank_transfer,
    SUM(discount) as total_discount
  FROM fees WHERE 1=1`;
  const params: any[] = [];

  if (date) {
    query += ' AND DATE(created_at) = ?';
    params.push(date);
  } else if (from_date && to_date) {
    query += ' AND DATE(created_at) BETWEEN ? AND ?';
    params.push(from_date, to_date);
  } else {
    const today = new Date().toISOString().split('T')[0];
    query += ' AND DATE(created_at) = ?';
    params.push(today);
  }

  const summary = await c.env.DB.prepare(query).bind(...params).first();
  return c.json(summary);
});

fees.post('/', async (c) => {
  const data = await c.req.json();
  const receiptNumber = generateReceiptNumber();
  const totalAmount = (data.consultation_fee || 0) + (data.additional_charges || 0) - (data.discount || 0);

  const result = await c.env.DB.prepare(
    `INSERT INTO fees (patient_id, doctor_id, branch_id,
     consultation_fee, additional_charges, discount, total_amount,
     payment_method, receipt_number, collected_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    data.patient_id, data.doctor_id,
    data.branch_id || null, data.consultation_fee || 0,
    data.additional_charges || 0, data.discount || 0, totalAmount,
    data.payment_method, receiptNumber, data.collected_by
  ).run();

  return c.json({ message: 'Fee collected', id: result.meta.last_row_id, receipt_number: receiptNumber }, 201);
});

function generateReceiptNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const r = Math.floor(Math.random() * 9000 + 1000);
  return `RCT${y}${m}${d}${r}`;
}

export default fees;
