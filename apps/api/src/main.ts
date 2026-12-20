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

async function bootstrap() {
  loadRootEnv();
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  await app.listen(3000);
}
bootstrap();
