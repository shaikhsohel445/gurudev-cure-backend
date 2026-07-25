import { Hono } from 'hono';
import { Env } from '../types';

const books = new Hono<{ Bindings: Env }>();

books.get('/', async (c) => {
  const { search, category, page = '1', limit = '20' } = c.req.query();
  const offset = (parseInt(page) - 1) * parseInt(limit);
  let query = 'SELECT * FROM books WHERE 1=1';
  let countQuery = 'SELECT COUNT(*) as total FROM books WHERE 1=1';
  const params: any[] = [];
  const countParams: any[] = [];

  if (search) {
    const clause = ' AND (title LIKE ? OR author LIKE ? OR category LIKE ?)';
    query += clause; countQuery += clause;
    const s = `%${search}%`;
    params.push(s, s, s); countParams.push(s, s, s);
  }
  if (category) {
    const clause = ' AND category = ?';
    query += clause; countQuery += clause;
    params.push(category); countParams.push(category);
  }

  query += ' ORDER BY title ASC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), offset);

  const [rows, count] = await Promise.all([
    c.env.DB.prepare(query).bind(...params).all(),
    c.env.DB.prepare(countQuery).bind(...countParams).first(),
  ]);

  return c.json({ books: rows.results, total: (count as any)?.total || 0 });
});

books.get('/:id', async (c) => {
  const id = c.req.param('id');
  const book = await c.env.DB.prepare('SELECT * FROM books WHERE id = ?').bind(id).first();
  if (!book) return c.json({ error: 'Book not found' }, 404);
  return c.json(book);
});

books.post('/', async (c) => {
  const data = await c.req.json();
  const result = await c.env.DB.prepare(
    'INSERT INTO books (title, author, publisher, edition, category, description, pdf_url, cover_image) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(
    data.title, data.author || null, data.publisher || null, data.edition || null,
    data.category || null, data.description || null, data.pdf_url || null, data.cover_image || null
  ).run();
  return c.json({ message: 'Book added', id: result.meta.last_row_id }, 201);
});

books.put('/:id', async (c) => {
  const id = c.req.param('id');
  const data = await c.req.json();
  await c.env.DB.prepare(
    `UPDATE books SET title=?, author=?, publisher=?, edition=?, category=?, description=?,
     pdf_url=?, cover_image=?, updated_at=datetime('now') WHERE id=?`
  ).bind(
    data.title, data.author || null, data.publisher || null, data.edition || null,
    data.category || null, data.description || null, data.pdf_url || null, data.cover_image || null, id
  ).run();
  return c.json({ message: 'Book updated' });
});

books.delete('/:id', async (c) => {
  const id = c.req.param('id');
  await c.env.DB.prepare('DELETE FROM books WHERE id = ?').bind(id).run();
  return c.json({ message: 'Book deleted' });
});

export default books;
