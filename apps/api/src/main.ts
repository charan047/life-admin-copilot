import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: ['http://localhost:3000'],
    credentials: true,
  });

  app.enableShutdownHooks(); // 👈 add this

  await app.listen(process.env.PORT ? Number(process.env.PORT) : 4000);
}
bootstrap();
