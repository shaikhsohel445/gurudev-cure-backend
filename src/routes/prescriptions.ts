import { Hono } from 'hono';
import { Env } from '../types';

const prescriptions = new Hono<{ Bindings: Env }>();

prescriptions.get('/', async (c) => {
  try {
    const { patient_id, page = '1', limit = '20' } = c.req.query();
    const offset = (parseInt(page) - 1) * parseInt(limit);
    let query = `SELECT pr.*, p.full_name as patient_name, p.patient_id as patient_code,
                 COALESCE(u.full_name, 'Unknown Doctor') as doctor_name, b.name as branch_name
                 FROM prescriptions pr
                 JOIN patients p ON pr.patient_id = p.id
                 LEFT JOIN users u ON pr.doctor_id = u.id
                 LEFT JOIN branches b ON pr.branch_id = b.id WHERE 1=1`;
    let countQuery = 'SELECT COUNT(*) as total FROM prescriptions WHERE 1=1';
    const params: any[] = [];
    const countParams: any[] = [];

    if (patient_id) {
      const clause = ' AND pr.patient_id = ?';
      query += clause; countQuery += clause;
      params.push(patient_id); countParams.push(patient_id);
    }

    query += ' ORDER BY pr.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const [rows, count] = await Promise.all([
      c.env.DB.prepare(query).bind(...params).all(),
      c.env.DB.prepare(countQuery).bind(...countParams).first(),
    ]);

    return c.json({ prescriptions: rows.results, total: (count as any)?.total || 0 });
  } catch (err) {
    console.error('GET /prescriptions error:', err);
    return c.json({ error: 'Failed to load prescriptions', details: String(err) }, 500);
  }
});

prescriptions.get('/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const prescription = await c.env.DB.prepare(
      `SELECT pr.*, p.full_name as patient_name, p.patient_id as patient_code,
       p.gender, p.age, p.mobile, p.blood_group, p.allergies, p.chronic_diseases,
       COALESCE(u.full_name, 'Unknown Doctor') as doctor_name, u.qualification, u.registration_number, u.specialization,
       b.name as branch_name, b.address as branch_address, b.contact_number as branch_contact,
       b.clinic_timing as branch_timing
       FROM prescriptions pr
       JOIN patients p ON pr.patient_id = p.id
       LEFT JOIN users u ON pr.doctor_id = u.id
       LEFT JOIN branches b ON pr.branch_id = b.id
       WHERE pr.id = ?`
    ).bind(id).first();
    if (!prescription) return c.json({ error: 'Prescription not found' }, 404);

    // Fetch previous visit for the same patient
    const prevVisit = await c.env.DB.prepare(
      `SELECT prescription_number, created_at, diagnosis, medicines, follow_up_date
       FROM prescriptions
       WHERE patient_id = ? AND id < ?
       ORDER BY id DESC LIMIT 1`
    ).bind((prescription as any).patient_id, id).first();

    let visitNumber = 1;
    const countResult = await c.env.DB.prepare(
      `SELECT COUNT(*) as cnt FROM prescriptions WHERE patient_id = ? AND id <= ?`
    ).bind((prescription as any).patient_id, id).first();
    if (countResult) visitNumber = (countResult as any).cnt || 1;

    const result: any = { ...prescription };
    result.visit_number = visitNumber;

    if (prevVisit) {
      let prevMeds = '';
      try {
        const parsed = JSON.parse((prevVisit as any).medicines);
        if (Array.isArray(parsed)) {
          prevMeds = parsed.map((m: any) => m.medicine_name).filter(Boolean).join(', ');
        }
      } catch { prevMeds = (prevVisit as any).medicines || ''; }

      result.previous_visit = {
        date: (prevVisit as any).created_at?.split('T')[0] || '',
        diagnosis: (prevVisit as any).diagnosis || '',
        medicines: prevMeds,
        follow_up_date: (prevVisit as any).follow_up_date || '',
      };
    }

    return c.json(result);
  } catch (err) {
    console.error('GET /prescriptions/:id error:', err);
    return c.json({ error: 'Failed to load prescription', details: String(err) }, 500);
  }
});

prescriptions.get('/barcode/:barcode', async (c) => {
  const barcode = c.req.param('barcode');
  const prescription = await c.env.DB.prepare(
    `SELECT pr.*, p.full_name as patient_name, p.patient_id as patient_code
     FROM prescriptions pr JOIN patients p ON pr.patient_id = p.id
     WHERE pr.barcode = ?`
  ).bind(barcode).first();
  if (!prescription) return c.json({ error: 'Prescription not found' }, 404);
  return c.json(prescription);
});

prescriptions.post('/', async (c) => {
  const data = await c.req.json();
  const payload = c.get('jwtPayload') as any;
  const prescNumber = generatePrescriptionNumber();
  const barcode = `${prescNumber}-${data.patient_id}-${Date.now()}`;
  const medicinesJson = JSON.stringify(data.medicines || []);

  const result = await c.env.DB.prepare(
    `INSERT INTO prescriptions (prescription_number, patient_id, doctor_id, branch_id,
     symptoms, diagnosis, investigations, advice, medicines, additional_notes, follow_up_date, doctor_notes, barcode)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    prescNumber, data.patient_id, payload.sub,
    data.branch_id || null, data.symptoms || null, data.diagnosis || null,
    data.investigations || null, data.advice || null, medicinesJson,
    data.additional_notes || null, data.follow_up_date || null, data.doctor_notes || null,
    barcode
  ).run();

  return c.json({
    message: 'Prescription created',
    id: result.meta.last_row_id,
    prescription_number: prescNumber,
    barcode,
  }, 201);
});

function generatePrescriptionNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const r = Math.floor(Math.random() * 9000 + 1000);
  return `RX${y}${m}${d}${r}`;
}

export default prescriptions;
