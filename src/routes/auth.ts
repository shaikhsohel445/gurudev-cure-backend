import { Hono } from 'hono';
import { Env, JWTPayload } from '../types';
import { signToken } from '../middleware/auth';

const auth = new Hono<{ Bindings: Env }>();

auth.post('/login', async (c) => {
  const { username, password } = await c.req.json();
  if (!username || !password) {
    return c.json({ error: 'Username and password required' }, 400);
  }
  const user = await c.env.DB.prepare(
    'SELECT id, username, password, role, full_name FROM users WHERE username = ? AND is_active = 1'
  ).bind(username).first();
  if (!user) {
    return c.json({ error: 'Invalid credentials' }, 401);
  }
  const valid = await verifyPassword(password, user.password as string);
  if (!valid) {
    return c.json({ error: 'Invalid credentials' }, 401);
  }
  const payload: JWTPayload = {
    sub: user.id as number,
    username: user.username as string,
    role: user.role as 'doctor' | 'receptionist',
    full_name: user.full_name as string,
  };
  const token = await signToken(payload, c.env.JWT_SECRET);
  return c.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      role: user.role,
      full_name: user.full_name,
    },
  });
});

auth.post('/register-receptionist', async (c) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader) return c.json({ error: 'Unauthorized' }, 401);

  const payload = await extractPayload(authHeader, c.env.JWT_SECRET);
  if (!payload || payload.role !== 'doctor') {
    return c.json({ error: 'Doctor access only' }, 403);
  }

  const { username, password, full_name, email, mobile, assigned_branch_id } = await c.req.json();
  if (!username || !password || !full_name) {
    return c.json({ error: 'Username, password, and full name required' }, 400);
  }

  const existing = await c.env.DB.prepare(
    'SELECT id FROM users WHERE username = ?'
  ).bind(username).first();
  if (existing) {
    return c.json({ error: 'Username already exists' }, 409);
  }

  const hashed = await hashPassword(password);
  const result = await c.env.DB.prepare(
    'INSERT INTO users (username, password, role, full_name, email, mobile, assigned_branch_id) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).bind(username, hashed, 'receptionist', full_name, email || null, mobile || null, assigned_branch_id || null).run();

  return c.json({ message: 'Receptionist created', id: result.meta.last_row_id }, 201);
});

auth.get('/me', async (c) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader) return c.json({ error: 'Unauthorized' }, 401);
  const payload = await extractPayload(authHeader, c.env.JWT_SECRET);
  if (!payload) return c.json({ error: 'Invalid token' }, 401);

  const user = await c.env.DB.prepare(
    'SELECT id, username, role, full_name, email, mobile, qualification, registration_number, specialization, clinic_logo, digital_signature, assigned_branch_id FROM users WHERE id = ?'
  ).bind(payload.sub).first();
  return c.json(user);
});

async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const key = await crypto.subtle.importKey(
    'raw', data, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(''));
  const computed = Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');
  return computed === hash;
}

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const key = await crypto.subtle.importKey(
    'raw', data, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(''));
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function extractPayload(authHeader: string, secret: string): Promise<JWTPayload | null> {
  try {
    const token = authHeader.split(' ')[1];
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [, payloadB64, signature] = parts;
    const key = await crypto.subtle.importKey(
      'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']
    );
    const valid = await crypto.subtle.verify(
      'HMAC', key, base64urlToBytes(signature),
      new TextEncoder().encode(`${parts[0]}.${payloadB64}`)
    );
    if (!valid) return null;
    return JSON.parse(new TextDecoder().decode(base64urlToBytes(payloadB64)));
  } catch {
    return null;
  }
}

function base64urlToBytes(str: string): Uint8Array {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) base64 += '=';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export default auth;
