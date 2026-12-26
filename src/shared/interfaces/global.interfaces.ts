export enum SupportedLanguages {
  ES = 'es',
  CA = 'ca',
  EN = 'en',
}

/**
 * The varieties of each language that an activity can say. One without it is
 * for the language in general.
 */
export const VARIETIES: Record<SupportedLanguages, string[]> = {
  [SupportedLanguages.CA]: [
    'ca-central',
    'ca-northwestern',
    'ca-franja',
    'ca-valencian',
    'ca-balearic',
    'ca-northern',
    'ca-algherese',
  ],
  [SupportedLanguages.ES]: [
    'es-peninsular',
    'es-andalusian',
    'es-canary',
    'es-mexican',
    'es-caribbean',
    'es-andean',
    'es-chilean',
    'es-rioplatense',
  ],
  [SupportedLanguages.EN]: [
    'en-british',
    'en-american',
    'en-irish',
    'en-canadian',
    'en-australian',
  ],
};

export enum UserRoles {
  teacher,
  learner,
}

export enum SystemRoles {
  admin,
  editor,
  user,
}
