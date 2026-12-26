import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { SETTINGS } from './shared/settings';
import * as functions from 'firebase-functions/v1';
import express from 'express';

const server = express();

const WHITELIST = ['https://textoo-fcd1f.web.app', 'http://localhost:4200'];
type AllowOrigin = (error: Error | null, allow?: boolean) => void;
const corsOptions = {
  // requests without origin (same site, curl, server to server) are allowed
  origin: (origin: string | undefined, callback: AllowOrigin) =>
    callback(null, !origin || WHITELIST.includes(origin)),
  allowedHeaders: [
    'origin',
    'x-requested-with',
    'x-http-method-override',
    'content-type',
    'accept',
    'authorization',
    'connection',
    'observe',
    'referer',
  ],
  credentials: true,
  methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
  preflightContinue: false,
  optionSuccessStatus: 200,
};

export const createNestServer = async (
  expressInstance: express.Application,
) => {
  const app = await NestFactory.create(
    AppModule,
    new ExpressAdapter(expressInstance),
  );

  app.enableCors(corsOptions);

  await app.init();
  return app;
};

let ready: Promise<void>;

// Not when the file is loaded: deploying also loads it, without the settings.
const start = () =>
  (ready ??= createNestServer(server)
    .then(() => console.log('Nest Ready'))
    .catch((e) => console.log('Nest could not start', e)));

// The routes exist only once Nest has started: a request that came earlier
// would get a 404.
export const api = functions
  .region('europe-west1')
  .runWith({ secrets: [...SETTINGS] })
  .https.onRequest(async (request, response) => {
    await start();
    server(request, response);
  });
