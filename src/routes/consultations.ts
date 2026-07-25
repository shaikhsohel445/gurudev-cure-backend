import { Hono } from 'hono';
import { Env } from '../types';

const consultations = new Hono<{ Bindings: Env }>();

consultations.get('/', async (c) => {
  const { patient_id, doctor_id, from_date, to_date, page = '1', limit = '20' } = c.req.query();
  const offset = (parseInt(page) - 1) * parseInt(limit);
  let query = `SELECT c.*, p.full_name as patient_name, p.patient_id as patient_code,
               u.full_name as doctor_name, b.name as branch_name
               FROM consultations c
               JOIN patients p ON c.patient_id = p.id
               JOIN users u ON c.doctor_id = u.id
               LEFT JOIN branches b ON c.branch_id = b.id WHERE 1=1`;
  let countQuery = 'SELECT COUNT(*) as total FROM consultations c WHERE 1=1';
  const params: any[] = [];
  const countParams: any[] = [];

  if (patient_id) {
    const clause = ' AND c.patient_id = ?';
    query += clause; countQuery += clause;
    params.push(patient_id); countParams.push(patient_id);
  }
  if (doctor_id) {
    const clause = ' AND c.doctor_id = ?';
    query += clause; countQuery += clause;
    params.push(doctor_id); countParams.push(doctor_id);
  }
  if (from_date) {
    const clause = ' AND c.visit_date >= ?';
    query += clause; countQuery += clause;
    params.push(from_date); countParams.push(from_date);
  }
  if (to_date) {
    const clause = ' AND c.visit_date <= ?';
    query += clause; countQuery += clause;
    params.push(to_date); countParams.push(to_date);
  }

  query += ' ORDER BY c.visit_date DESC, c.visit_time DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), offset);

  const [rows, count] = await Promise.all([
    c.env.DB.prepare(query).bind(...params).all(),
    c.env.DB.prepare(countQuery).bind(...countParams).first(),
  ]);

  return c.json({ consultations: rows.results, total: (count as any)?.total || 0 });
});

consultations.get('/:id', async (c) => {
  const id = c.req.param('id');
  const consultation = await c.env.DB.prepare(
    `SELECT c.*, p.full_name as patient_name, p.patient_id as patient_code,
     u.full_name as doctor_name, b.name as branch_name
     FROM consultations c
     JOIN patients p ON c.patient_id = p.id
     JOIN users u ON c.doctor_id = u.id
     LEFT JOIN branches b ON c.branch_id = b.id
     WHERE c.id = ?`
  ).bind(id).first();
  if (!consultation) return c.json({ error: 'Consultation not found' }, 404);
  return c.json(consultation);
});

consultations.post('/', async (c) => {
  const data = await c.req.json();
  const result = await c.env.DB.prepare(
    `INSERT INTO consultations (patient_id, doctor_id, branch_id, visit_date, visit_time,
     symptoms, diagnosis, investigations, advice, notes, follow_up_date, consultation_fee)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    data.patient_id, data.doctor_id, data.branch_id || null,
    data.visit_date || new Date().toISOString().split('T')[0],
    data.visit_time || new Date().toTimeString().split(' ')[0],
    data.symptoms || null, data.diagnosis || null, data.investigations || null,
    data.advice || null, data.notes || null, data.follow_up_date || null,
    data.consultation_fee || 0
  ).run();

  return c.json({ message: 'Consultation saved', id: result.meta.last_row_id }, 201);
});

export default consultations;
