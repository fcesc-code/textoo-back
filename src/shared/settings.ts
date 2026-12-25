/**
 * What can not be in the code. Google gives them to the function when it runs,
 * so they are not there while it is being deployed: read them only when needed.
 */
export const SETTINGS = ['MONGODB_URI', 'SECRET_KEY'] as const;

export function setting(name: (typeof SETTINGS)[number]): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`The setting ${name} is missing`);
  return value;
}
