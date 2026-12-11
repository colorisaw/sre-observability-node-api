import express from 'express';
import { requestContext } from './middlewares/requestContext.js';
import healthRouter from './routes/health.js';
import tasksRouter from './routes/tasks.js';
import { errorHandler } from './middlewares/errorHandler.js';

const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use(requestContext);

app.use(healthRouter);
app.use(tasksRouter);

app.use((req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route not found: ${req.method} ${req.originalUrl || req.url}`,
    },
    request_id: req.requestId,
  });
});

app.use(errorHandler);

export default app;