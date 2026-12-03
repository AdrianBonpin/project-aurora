import { Router } from 'express';
import { asc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { services } from '../db/schema.ts';
import { auth, role } from '../middleware/auth.ts';
import { httpError, toId } from '../utils.ts';

const router = Router();

function check(body: Record<string, unknown>) {
  const name = String(body.name || '').trim();
  const duration = Number(body.duration_minutes);
  const price = Number(body.price);
  if (!name) throw httpError(400, 'Service name is required');
  if (!Number.isInteger(duration) || duration < 5 || duration > 480) {
    throw httpError(400, 'Duration must be a whole number of minutes (5 to 480)');
  }
  if (!Number.isFinite(price) || price < 0 || price >= 1_000_000) {
    throw httpError(400, 'Price must be 0 or more (and below 1,000,000)');
  }
  return { name, duration_minutes: duration, price };
}

// GET /api/services
router.get('/', auth, async (req, res) => {
  res.json(await db.select().from(services).orderBy(asc(services.name)));
});

// POST /api/services  (admin)
router.post('/', auth, role('admin'), async (req, res) => {
  const [svc] = await db.insert(services).values(check(req.body)).returning({ service_id: services.service_id });
  res.status(201).json({ service_id: svc.service_id, message: 'Service added' });
});

// PUT /api/services/:id  (admin)
router.put('/:id', auth, role('admin'), async (req, res) => {
  const values = check(req.body);
  const updated = await db
    .update(services)
    .set(values)
    .where(eq(services.service_id, toId(req.params.id, 'Service')))
    .returning({ service_id: services.service_id });
  if (updated.length === 0) throw httpError(404, 'Service not found');
  res.json({ message: 'Service updated' });
});

// DELETE /api/services/:id  (admin)
router.delete('/:id', auth, role('admin'), async (req, res) => {
  const deleted = await db
    .delete(services)
    .where(eq(services.service_id, toId(req.params.id, 'Service')))
    .returning({ service_id: services.service_id });
  if (deleted.length === 0) throw httpError(404, 'Service not found');
  res.json({ message: 'Service deleted' });
});

export default router;
