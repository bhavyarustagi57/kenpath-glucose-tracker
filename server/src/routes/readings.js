import { Router } from 'express';
import { query } from '../db.js';
import { MAX_READINGS_PER_DAY, SLOT_UTC_TIME } from '../constants.js';
import { requireAuth } from '../auth/session.js';
import { validateListQuery, validateReadingInput, validateReportDate } from '../validation.js';

const router = Router();
const COLUMNS = 'id, user_id, value_mgdl, reading_date, slot, measured_at, note, created_at, updated_at';
router.use(requireAuth);

function toApi(row) {
  return {
    id: row.id,
    value: row.value_mgdl,
    date: typeof row.reading_date === 'string' ? row.reading_date : row.reading_date.toISOString().slice(0, 10),
    slot: row.slot,
    measuredAt: row.measured_at.toISOString(),
    note: row.note,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function dateRanges(date) {
  const [year, month] = date.split('-').map(Number);
  const monthStart = `${date.slice(0, 7)}-01`;
  const previousStartDate = new Date(Date.UTC(year, month - 2, 1));
  const previousStart = previousStartDate.toISOString().slice(0, 10);
  const previousEndDate = new Date(Date.UTC(year, month - 1, 0));
  const previousEnd = previousEndDate.toISOString().slice(0, 10);
  return { monthStart, previousStart, previousEnd };
}

function slotTime(date, slot) {
  return new Date(`${date}T${SLOT_UTC_TIME.get(slot)}:00.000Z`);
}

function numeric(value) {
  return value === null || value === undefined ? null : Number(value);
}

function summary(count, average, min, max) {
  return { count: Number(count ?? 0), average: average === null || average === undefined ? null : Math.round(Number(average) * 10) / 10, min: numeric(min), max: numeric(max) };
}

function conflictResponse(res) {
  return res.status(409).json({ error: { message: 'A reading already exists for this meal slot on that date.', fields: { slot: 'Choose a different slot or edit the existing reading.' } } });
}

router.get('/reports', async (req, res, next) => {
  const parsed = validateReportDate(req.query.date);
  if (!parsed.ok) return res.status(400).json({ error: { message: 'Choose a valid report date.', fields: parsed.errors } });
  const date = parsed.value.date;
  const { monthStart, previousStart, previousEnd } = dateRanges(date);
  try {
    const [dailyStats, mtdStats, previousStats, dailyResult] = await Promise.all([
      query(
        `SELECT count(*)::int AS count, avg(value_mgdl) AS average,
                min(value_mgdl)::int AS min, max(value_mgdl)::int AS max
           FROM readings WHERE user_id = $1 AND reading_date = $2::date`,
        [req.user.id, date],
      ),
      query(
        `SELECT count(*)::int AS count, avg(value_mgdl) AS average,
                min(value_mgdl)::int AS min, max(value_mgdl)::int AS max
           FROM readings WHERE user_id = $1 AND reading_date >= $2::date AND reading_date <= $3::date`,
        [req.user.id, monthStart, date],
      ),
      query(
        `SELECT count(*)::int AS count, avg(value_mgdl) AS average,
                min(value_mgdl)::int AS min, max(value_mgdl)::int AS max
           FROM readings WHERE user_id = $1 AND reading_date >= $2::date AND reading_date <= $3::date`,
        [req.user.id, previousStart, previousEnd],
      ),
      query(
        `SELECT ${COLUMNS} FROM readings
          WHERE user_id = $1 AND reading_date = $2::date
          ORDER BY measured_at, id`,
        [req.user.id, date],
      ),
    ]);
    return res.json({
      date,
      daily: { ...summary(dailyStats.rows[0].count, dailyStats.rows[0].average, dailyStats.rows[0].min, dailyStats.rows[0].max), readings: dailyResult.rows.map(toApi) },
      monthToDate: { startDate: monthStart, endDate: date, ...summary(mtdStats.rows[0].count, mtdStats.rows[0].average, mtdStats.rows[0].min, mtdStats.rows[0].max) },
      previousMonth: { startDate: previousStart, endDate: previousEnd, ...summary(previousStats.rows[0].count, previousStats.rows[0].average, previousStats.rows[0].min, previousStats.rows[0].max) },
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/', async (req, res, next) => {
  const parsed = validateListQuery(req.query);
  if (!parsed.ok) return res.status(400).json({ error: { message: 'Some query parameters are invalid.', fields: parsed.errors } });
  try {
    const { rows } = await query(
      `SELECT ${COLUMNS} FROM readings WHERE user_id = $1
        ORDER BY reading_date DESC, measured_at DESC, id DESC
        LIMIT $2`,
      [req.user.id, parsed.value.limit],
    );
    return res.json({ readings: rows.map(toApi) });
  } catch (error) { return next(error); }
});

router.get('/:id', async (req, res, next) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: { message: 'Reading id must be a positive whole number.' } });
  try {
    const { rows } = await query(`SELECT ${COLUMNS} FROM readings WHERE id = $1 AND user_id = $2`, [id, req.user.id]);
    if (!rows.length) return res.status(404).json({ error: { message: 'Reading was not found.' } });
    return res.json({ reading: toApi(rows[0]) });
  } catch (error) { return next(error); }
});

router.post('/', async (req, res, next) => {
  const parsed = validateReadingInput(req.body);
  if (!parsed.ok) return res.status(400).json({ error: { message: 'Check the highlighted fields.', fields: parsed.errors } });
  const { date, slot, value, note } = parsed.value;
  try {
    const countResult = await query('SELECT count(*)::int AS count FROM readings WHERE user_id = $1 AND reading_date = $2::date', [req.user.id, date]);
    if (countResult.rows[0].count >= MAX_READINGS_PER_DAY) return res.status(409).json({ error: { message: 'You can add only 4 readings per day.', fields: { date: 'This date already has four readings.' } } });
    const { rows } = await query(
      `INSERT INTO readings (user_id, reading_date, slot, value_mgdl, measured_at, note)
       VALUES ($1, $2::date, $3, $4, $5, $6) RETURNING ${COLUMNS}`,
      [req.user.id, date, slot, value, slotTime(date, slot), note],
    );
    return res.status(201).json({ reading: toApi(rows[0]) });
  } catch (error) {
    if (error.code === '23505') return conflictResponse(res);
    return next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: { message: 'Reading id must be a positive whole number.' } });
  const parsed = validateReadingInput(req.body);
  if (!parsed.ok) return res.status(400).json({ error: { message: 'Check the highlighted fields.', fields: parsed.errors } });
  const { date, slot, value, note } = parsed.value;
  try {
    const { rows } = await query(
      `UPDATE readings SET reading_date = $1::date, slot = $2, value_mgdl = $3,
              measured_at = $4, note = $5, updated_at = now()
        WHERE id = $6 AND user_id = $7 RETURNING ${COLUMNS}`,
      [date, slot, value, slotTime(date, slot), note, id, req.user.id],
    );
    if (!rows.length) return res.status(404).json({ error: { message: 'Reading was not found.' } });
    return res.json({ reading: toApi(rows[0]) });
  } catch (error) {
    if (error.code === '23505') return conflictResponse(res);
    return next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: { message: 'Reading id must be a positive whole number.' } });
  try {
    const { rowCount } = await query('DELETE FROM readings WHERE id = $1 AND user_id = $2', [id, req.user.id]);
    if (!rowCount) return res.status(404).json({ error: { message: 'Reading was not found.' } });
    return res.status(204).end();
  } catch (error) { return next(error); }
});

function parseId(raw) {
  const parsed = Number(String(raw).trim());
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export default router;
