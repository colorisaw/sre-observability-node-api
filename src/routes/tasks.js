import { Router } from 'express';
import { pool } from '../db/pool.js';

const router = Router();

const ALLOWED_STATUSES = new Set(['open', 'in_progress', 'done']);
const ALLOWED_PRIORITIES = new Set(['low', 'medium', 'high']);

function createHttpError(statusCode, message, code = 'BAD_REQUEST') {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

router.post('/tasks', async (req, res, next) => {
  try {
    const {
      title,
      description = null,
      status = 'open',
      priority = 'medium',
    } = req.body ?? {};

    if (typeof title !== 'string' || title.trim().length === 0) {
      throw createHttpError(400, 'Required field "title" is missing.', 'VALIDATION_ERROR');
    }

    if (title.trim().length > 255) {
      throw createHttpError(
        400,
        'The "title" field must be shorter than 255 characters.',
        'VALIDATION_ERROR'
      );
    }

    if (!ALLOWED_STATUSES.has(status)) {
      throw createHttpError(
        400,
        `Status not valid. Accepted values: ${Array.from(ALLOWED_STATUSES).join(', ')}.`,
        'VALIDATION_ERROR'
      );
    }

    if (!ALLOWED_PRIORITIES.has(priority)) {
      throw createHttpError(
        400,
        `Priority not valid. Accepted values: ${Array.from(ALLOWED_PRIORITIES).join(', ')}.`,
        'VALIDATION_ERROR'
      );
    }

    const query = `
      INSERT INTO tasks (title, description, status, priority)
      VALUES ($1, $2, $3, $4)
      RETURNING id, title, description, status, priority, created_at, updated_at
    `;
    const values = [
      title.trim(),
      description === null ? null : String(description),
      status,
      priority,
    ];

    const { rows } = await pool.query(query, values);
    req.log.info({ task_id: rows[0].id }, 'Task created successfully');

    res.status(201).json({
      data: rows[0],
      request_id: req.requestId,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/tasks', async (req, res, next) => {
  try {
    const { status, priority } = req.query;
    const conditions = [];
    const values = [];

    if (status !== undefined) {
      if (typeof status !== 'string' || !ALLOWED_STATUSES.has(status)) {
        throw createHttpError(
          400,
          `Status filter not valid. Accepted values: ${Array.from(ALLOWED_STATUSES).join(', ')}.`,
          'VALIDATION_ERROR'
        );
      }
      values.push(status);
      conditions.push(`status = $${values.length}`);
    }

    if (priority !== undefined) {
      if (typeof priority !== 'string' || !ALLOWED_PRIORITIES.has(priority)) {
        throw createHttpError(
          400,
          `Priority filter not valid. Accepted values: ${Array.from(ALLOWED_PRIORITIES).join(', ')}.`,
          'VALIDATION_ERROR'
        );
      }
      values.push(priority);
      conditions.push(`priority = $${values.length}`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `
      SELECT id, title, description, status, priority, created_at, updated_at
      FROM tasks
      ${whereClause}
      ORDER BY created_at DESC
    `;

    const { rows } = await pool.query(query, values);

    res.status(200).json({
      data: rows,
      count: rows.length,
      request_id: req.requestId,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/tasks/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const query = `
      SELECT id, title, description, status, priority, created_at, updated_at
      FROM tasks
      WHERE id = $1
    `;
    const { rows } = await pool.query(query, [id]);

    if (rows.length === 0) {
      throw createHttpError(404, 'Task not found.', 'NOT_FOUND');
    }

    res.status(200).json({
      data: rows[0],
      request_id: req.requestId,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/tasks/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { title, description, status, priority } = req.body ?? {};

    const updates = [];
    const values = [];

    if (title !== undefined) {
      if (typeof title !== 'string' || title.trim().length === 0 || title.trim().length > 255) {
        throw createHttpError(
          400,
          'The "title" field must NOT be empty and MUST be shorter than 255 characters.',
          'VALIDATION_ERROR'
        );
      }
      values.push(title.trim());
      updates.push(`title = $${values.length}`);
    }

    if (description !== undefined) {
      values.push(description === null ? null : String(description));
      updates.push(`description = $${values.length}`);
    }

    if (status !== undefined) {
      if (!ALLOWED_STATUSES.has(status)) {
        throw createHttpError(
          400,
          `Status not valid. Accepted values: ${Array.from(ALLOWED_STATUSES).join(', ')}.`,
          'VALIDATION_ERROR'
        );
      }
      values.push(status);
      updates.push(`status = $${values.length}`);
    }

    if (priority !== undefined) {
      if (!ALLOWED_PRIORITIES.has(priority)) {
        throw createHttpError(
          400,
          `Priority not valid. Accepted values: ${Array.from(ALLOWED_PRIORITIES).join(', ')}.`,
          'VALIDATION_ERROR'
        );
      }
      values.push(priority);
      updates.push(`priority = $${values.length}`);
    }

    if (updates.length === 0) {
      throw createHttpError(
        400,
        'Provide at least one valid field to update (title, description, status, priority).',
        'VALIDATION_ERROR'
      );
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    const query = `
      UPDATE tasks
      SET ${updates.join(', ')}
      WHERE id = $${values.length}
      RETURNING id, title, description, status, priority, created_at, updated_at
    `;

    const { rows } = await pool.query(query, values);

    if (rows.length === 0) {
      throw createHttpError(404, 'Task not found.', 'NOT_FOUND');
    }

    req.log.info({ task_id: rows[0].id }, 'Task updated successfully');

    res.status(200).json({
      data: rows[0],
      request_id: req.requestId,
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/tasks/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const query = `
      DELETE FROM tasks
      WHERE id = $1
      RETURNING id
    `;
    const { rows } = await pool.query(query, [id]);

    if (rows.length === 0) {
      throw createHttpError(404, 'Task not found.', 'NOT_FOUND');
    }

    req.log.info({ task_id: rows[0].id }, 'Task removed successfully');

    res.status(200).json({
      deleted: true,
      id: rows[0].id,
      request_id: req.requestId,
    });
  } catch (err) {
    next(err);
  }
});

export default router;