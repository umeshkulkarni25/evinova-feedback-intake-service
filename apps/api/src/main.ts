import { join } from 'path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

// Repo-root .env holds keys and model names. Already-set variables win, so the npm scripts' LLM_PROVIDER stays.
function loadRootEnv() {
  try {
    process.loadEnvFile(join(__dirname, '../../../.env'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

// API_PORT from the env or root .env; defaults to 3000. Fails fast on a bad value.
function resolvePort(raw = process.env.API_PORT): number {
  if (raw === undefined || raw === '') return 3000;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`API_PORT must be an integer from 1 to 65535, got "${raw}"`);
  }
  return port;
}

async function bootstrap() {
  loadRootEnv();
  const port = resolvePort();
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  await app.listen(port);
}
bootstrap();
