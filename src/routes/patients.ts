import { Hono } from 'hono';
import { Env } from '../types';

const patients = new Hono<{ Bindings: Env }>();

patients.get('/', async (c) => {
  const { search, page = '1', limit = '20' } = c.req.query();
  const offset = (parseInt(page) - 1) * parseInt(limit);
  let query = 'SELECT * FROM patients';
  let countQuery = 'SELECT COUNT(*) as total FROM patients';
  const params: any[] = [];

  if (search) {
    const where = ' WHERE patient_id LIKE ? OR full_name LIKE ? OR mobile LIKE ?';
    query += where;
    countQuery += where;
    const s = `%${search}%`;
    params.push(s, s, s);
  }

  query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  const countParams = [...params];
  params.push(parseInt(limit), offset);

  const [rows, count] = await Promise.all([
    c.env.DB.prepare(query).bind(...params).all(),
    c.env.DB.prepare(countQuery).bind(...countParams).first(),
  ]);

  return c.json({
    patients: rows.results,
    total: (count as any)?.total || 0,
    page: parseInt(page),
    limit: parseInt(limit),
  });
});

patients.get('/:id', async (c) => {
  const id = c.req.param('id');
  const numId = parseInt(id);
  let patient;
  if (!isNaN(numId)) {
    patient = await c.env.DB.prepare('SELECT * FROM patients WHERE id = ?').bind(numId).first();
  }
  if (!patient) {
    patient = await c.env.DB.prepare('SELECT * FROM patients WHERE patient_id = ?').bind(id).first();
  }
  if (!patient) return c.json({ error: 'Patient not found' }, 404);
  return c.json(patient);
});

patients.get('/:id/timeline', async (c) => {
  const id = c.req.param('id');
  const prescriptions = await c.env.DB.prepare(
    `SELECT pr.*, u.full_name as doctor_name
     FROM prescriptions pr
     JOIN users u ON pr.doctor_id = u.id
     WHERE pr.patient_id = ?
     ORDER BY pr.created_at DESC`
  ).bind(id).all();
  return c.json(prescriptions.results);
});

patients.post('/', async (c) => {
  const data = await c.req.json();
  const patientId = generatePatientId();
  const result = await c.env.DB.prepare(
    `INSERT INTO patients (patient_id, full_name, gender, date_of_birth, age, mobile, alternate_mobile,
     email, address, city, state, blood_group, occupation, emergency_contact,
     allergies, chronic_diseases, previous_surgery, current_medication, medical_remarks)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    patientId, data.full_name, data.gender, data.date_of_birth, data.age,
    data.mobile, data.alternate_mobile || null, data.email || null,
    data.address || null, data.city || null, data.state || null,
    data.blood_group || null, data.occupation || null, data.emergency_contact || null,
    data.allergies || null, data.chronic_diseases || null, data.previous_surgery || null,
    data.current_medication || null, data.medical_remarks || null
  ).run();

  const numericId = result.meta.last_row_id;
  const today = new Date().toISOString().split('T')[0];
  const lastToken = await c.env.DB.prepare(
    "SELECT MAX(token_number) as last_num FROM tokens WHERE DATE(created_at) = ?"
  ).bind(today).first();
  const nextToken = ((lastToken as any)?.last_num || 0) + 1;
  await c.env.DB.prepare(
    'INSERT INTO tokens (patient_id, branch_id, token_number, status) VALUES (?, ?, ?, ?)'
  ).bind(numericId, data.branch_id || null, nextToken, 'waiting').run();

  return c.json({ message: 'Patient registered', id: numericId, patient_id: patientId, token_number: nextToken }, 201);
});

patients.put('/:id', async (c) => {
  const id = c.req.param('id');
  const data = await c.req.json();
  await c.env.DB.prepare(
    `UPDATE patients SET full_name=?, gender=?, date_of_birth=?, age=?, mobile=?, alternate_mobile=?,
     email=?, address=?, city=?, state=?, blood_group=?, occupation=?, emergency_contact=?,
     allergies=?, chronic_diseases=?, previous_surgery=?, current_medication=?, medical_remarks=?,
     updated_at=datetime('now') WHERE id=?`
  ).bind(
    data.full_name, data.gender, data.date_of_birth, data.age,
    data.mobile, data.alternate_mobile || null, data.email || null,
    data.address || null, data.city || null, data.state || null,
    data.blood_group || null, data.occupation || null, data.emergency_contact || null,
    data.allergies || null, data.chronic_diseases || null, data.previous_surgery || null,
    data.current_medication || null, data.medical_remarks || null, id
  ).run();
  return c.json({ message: 'Patient updated' });
});

function generatePatientId(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const r = Math.floor(Math.random() * 9000 + 1000);
  return `PT${y}${m}${d}${r}`;
}

export default patients;
