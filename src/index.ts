import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { Env } from './types';
import { authMiddleware } from './middleware/auth';
import auth from './routes/auth';
import patients from './routes/patients';
import prescriptions from './routes/prescriptions';
import fees from './routes/fees';
import medicines from './routes/medicines';
import books from './routes/books';
import branches from './routes/branches';
import receptionists from './routes/receptionists';
import dashboard from './routes/dashboard';
import tokens from './routes/tokens';

const app = new Hono<{ Bindings: Env }>();

app.use('*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
}));

app.get('/', (c) => c.json({ message: 'Doctor Clinic Management API v1.2', status: 'running' }));

app.route('/api/auth', auth);

app.use('*', authMiddleware);

app.route('/api/patients', patients);
app.route('/api/prescriptions', prescriptions);
app.route('/api/fees', fees);
app.route('/api/medicines', medicines);
app.route('/api/books', books);
app.route('/api/branches', branches);
app.route('/api/receptionists', receptionists);
app.route('/api/dashboard', dashboard);
app.route('/api/tokens', tokens);

app.notFound((c) => c.json({ error: 'Not found' }, 404));
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: 'Internal server error' }, 500);
});

export default app;
