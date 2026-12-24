import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import * as express from 'express';
import { AppModule } from './app.module';
import { loadConfig } from './config/app-config';

async function bootstrap(): Promise<void> {
  const config = loadConfig();

  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn'],
    bodyParser: false,
  });

  const expressApp = app.getHttpAdapter().getInstance() as express.Express;
  expressApp.disable('etag');
  expressApp.disable('x-powered-by');

  // Mount raw binary body parser for POST /api/uploads BEFORE JSON parsing.
  app.use('/api/uploads', express.raw({ type: '*/*', limit: '10mb' }));
  app.use(express.json({ limit: '1mb' }));

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: false,
    }),
  );

  app.enableShutdownHooks();
  await app.listen(config.port, '0.0.0.0');
}

void bootstrap();
