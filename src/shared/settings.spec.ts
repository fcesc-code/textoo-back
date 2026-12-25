import { setting } from './settings';

describe('setting', () => {
  const before = process.env.SECRET_KEY;

  afterEach(() => {
    process.env.SECRET_KEY = before;
  });

  it('should ignore the end of line that comes with a pasted value', () => {
    process.env.SECRET_KEY = 'value\n';
    expect(setting('SECRET_KEY')).toBe('value');
  });

  it('should say which one is missing', () => {
    delete process.env.SECRET_KEY;
    expect(() => setting('SECRET_KEY')).toThrow('SECRET_KEY');
  });
});
