import 'dotenv/config';
import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.enableCors();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, transformOptions: { enableImplicitConversion: false } }));

  // Swagger — API құжаттамасы: http://localhost:3000/api/docs
  const config = new DocumentBuilder()
    .setTitle('AUTOCORE API')
    .setDescription('Автосервис (СТО) жұмысын автоматтандыру жүйесі — тақырып №6. Токен алу: POST /api/auth/login, содан кейін «Authorize» батырмасы.')
    .setVersion('1.0')
    .addBearerAuth()
    .addSecurityRequirements('bearer')
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config), {
    swaggerOptions: { persistAuthorization: true },
  });

  const port = Number(process.env.PORT) || 3000;
  await app.listen(port);
  console.log(`AUTOCORE API: http://localhost:${port}/api  ·  Swagger: http://localhost:${port}/api/docs`);
}
bootstrap();
