// Must run before AppModule is imported — modules read process.env at import time.
import "dotenv/config";
import "reflect-metadata";
import { Logger, ValidationPipe, VersioningType } from "@nestjs/common";
import { NestFactory, Reflector } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import { ResponseInterceptor } from "./common/response.interceptor";
import { AllExceptionsFilter } from "./common/all-exceptions.filter";
import { wrapDocumentInEnvelope } from "./common/swagger-envelope";
import { corsOptions, corsOriginList } from "./common/cors";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Devices bootstrap from a browser/Tauri origin before any session exists,
  // and every call carries a custom auth header — so the browser preflights.
  // Without this, that preflight 404s and the request never leaves. See
  // `common/cors.ts`.
  app.enableCors(corsOptions());
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: "1" });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Same envelope as client-backend: `{ success, message, data }` on every
  // response, so a device parses one shape across both services.
  app.useGlobalInterceptors(new ResponseInterceptor(app.get(Reflector)));
  app.useGlobalFilters(new AllExceptionsFilter());

  const config = new DocumentBuilder()
    .setTitle("directory-service")
    .setDescription(
      "Resolves Client Code + Device Code to a tenant backend. Runs before login. " +
        "Every response is returned as `{ success, message, data }`.",
    )
    .setVersion("1.0")
    .build();

  const document = wrapDocumentInEnvelope(
    SwaggerModule.createDocument(app, config),
  );
  SwaggerModule.setup("v1/docs", app, document, {
    jsonDocumentUrl: "v1/docs-json",
  });

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  const log = new Logger("bootstrap");
  log.log(`directory-service on http://localhost:${port} (docs: /v1/docs)`);
  // Logged because a blocked frontend looks like a dead server from the
  // browser — seeing the allowlist here turns that into a five-second fix.
  log.log(`CORS allows: ${corsOriginList().join(", ")}`);
}

bootstrap();
