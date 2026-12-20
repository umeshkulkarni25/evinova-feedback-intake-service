import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import serverlessExpress from '@codegenie/serverless-express';
import express from 'express';
import type { Handler } from 'aws-lambda';
import { AppModule } from './app.module';

// Lambda entry: boots the same Nest app as main.ts, but on an Express instance
// handed to serverless-express instead of listening on a port. The app is built
// once per cold start and reused by warm invocations.
let cached: Handler | undefined;

async function bootstrap(): Promise<Handler> {
  const server = express();
  const app = await NestFactory.create(AppModule, new ExpressAdapter(server));
  app.enableCors();
  await app.init();
  return serverlessExpress({ app: server });
}

export const handler: Handler = async (event, context, callback) => {
  cached ??= await bootstrap();
  return cached(event, context, callback);
};
