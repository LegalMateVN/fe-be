// First, before anything reads process.env: the rate limits are read
// when their modules load (ThrottlerModule.forRoot, the @Throttle
// decorators), which is before ConfigModule gets to load .env. Docker
// passes .env in as the environment, but a backend started directly
// (`npm run start:dev`) would otherwise run on the default limits.
import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { corsOrigins } from './common/cors-origins';
import { trustProxyHops } from './common/trust-proxy';
import { AllExceptionsFilter } from './filters/http-exception.filter';
import { LocalizationInterceptor } from './interceptors/localization.interceptor';
import { LoggingInterceptor } from './interceptors/logging.interceptor';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const proxyHops = trustProxyHops();
  if (proxyHops !== undefined) app.set('trust proxy', proxyHops);
  const allowedOrigins = corsOrigins();

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, allow?: boolean) => void,
    ) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error('Not allowed by CORS'));
    },
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
    // A file download's name (an AI answer's Excel export), readable by
    // the web app on its other origin.
    exposedHeaders: ['Content-Disposition'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      validationError: {
        target: false,
        value: false,
      },
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(
    new LoggingInterceptor(),
    new LocalizationInterceptor(),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('LegalMateVN API')
    .setDescription('API documentation for the LegalMateVN system')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const documentFactory = () =>
    SwaggerModule.createDocument(app, swaggerConfig);

  SwaggerModule.setup('api/docs', app, documentFactory);

  await app.listen(process.env.PORT ?? 3000);
}

void bootstrap();
