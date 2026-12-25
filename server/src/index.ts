import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRouter from './routes/auth';
import projectsRouter from './routes/projects';
import promptsRouter from './routes/prompts';
import testRouter from './routes/test';
import casesRouter from './routes/cases';
import suiteRouter from './routes/suite';

import settingsRouter from './routes/settings';
import analyticsRouter from './routes/analytics';
import exportRouter from './routes/export';
import publicRouter from './routes/public';
import { ready } from './db';

dotenv.config();

if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'promptvault-local-dev-secret';
  console.warn('JWT_SECRET is not set. Using a local development secret.');
}

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:3000' }));
app.use(express.json());

app.use('/api/auth', authRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/export', exportRouter);
app.use('/api/public', publicRouter);
app.use('/api', promptsRouter);
app.use('/api', casesRouter);
app.use('/api', suiteRouter);
app.use('/api/test', testRouter);

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

const PORT = process.env.PORT || 5001;

ready()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error('Failed to start database', error);
    process.exit(1);
  });
