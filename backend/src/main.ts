import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const jwtSecret = process.env.JWT_ACCESS_SECRET;
  if (!jwtSecret || Buffer.byteLength(jwtSecret, 'utf8') < 32) {
    throw new Error('JWT_ACCESS_SECRET must be configured with at least 32 bytes.');
  }

  const app = await NestFactory.create(AppModule);
  // Render terminates TLS at its proxy. Trust the immediate proxy so IP-based
  // throttling uses the forwarded client IP instead of one shared proxy address.
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  app.setGlobalPrefix('api/v1');
  app.enableCors({
    origin: process.env.FRONTEND_URL?.split(',').map((origin) => origin.trim()).filter(Boolean)
      || ['http://localhost:5173'],
    credentials: true,
  });
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: true,
  }));
  await app.listen(process.env.PORT || 3000, '0.0.0.0');
}

bootstrap();
