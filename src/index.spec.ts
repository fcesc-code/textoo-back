import { createServer, Server } from 'http';
import { AddressInfo } from 'net';

let mockStart: () => Promise<void>;

jest.mock('./app.module', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Controller, Get, Module } = require('@nestjs/common');

  @Controller('hello')
  class HelloController {
    @Get()
    hello() {
      return { hello: 'world' };
    }
  }

  @Module({
    controllers: [HelloController],
    providers: [{ provide: 'START', useFactory: () => mockStart() }],
  })
  class AppModule {}

  return { AppModule };
});

/* The function as Firebase loads it, asked before Nest has started */
describe.each(['api', 'textoo'])('%s function', (name) => {
  let http: Server;

  const firstRequest = async () => {
    let api: any;
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      api = require('./index')[name];
    });
    http = createServer(api);
    await new Promise<void>((done) => http.listen(0, '127.0.0.1', done));
    const { port } = http.address() as AddressInfo;
    return fetch(`http://127.0.0.1:${port}/hello`);
  };

  beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation();
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await new Promise((done) => http.close(done));
  });

  it('should keep the first requests waiting until it has started', async () => {
    mockStart = () => new Promise((done) => setTimeout(done, 300));

    const response = await firstRequest();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ hello: 'world' });
  });

  it('should load without the settings and say which ones it needs', async () => {
    mockStart = jest.fn(async () => undefined);

    const response = firstRequest();
    expect(mockStart).not.toHaveBeenCalled();
    await response;

    const { __endpoint } = http.listeners('request')[0] as any;
    expect(
      __endpoint.secretEnvironmentVariables
        .map((secret: { key: string }) => secret.key)
        .sort(),
    ).toEqual(['MONGODB_URI', 'SECRET_KEY']);
  });
});
