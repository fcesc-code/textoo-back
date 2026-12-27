/** What several collections share. */

/** The id of a document, written by MongoDB: 24 hexadecimal digits. */
export type Id = string;

/** Languages of the activities, with the codes of the ISO 639-1. */
export type Language = 'ca' | 'es' | 'en';

/** For the language in general, an activity does not have a variety. */
export type Variety =
  | 'ca-central'
  | 'ca-northwestern'
  | 'ca-franja'
  | 'ca-valencian'
  | 'ca-balearic'
  | 'ca-northern'
  | 'ca-algherese'
  | 'es-peninsular'
  | 'es-andalusian'
  | 'es-canary'
  | 'es-mexican'
  | 'es-caribbean'
  | 'es-andean'
  | 'es-chilean'
  | 'es-rioplatense'
  | 'en-british'
  | 'en-american'
  | 'en-irish'
  | 'en-canadian'
  | 'en-australian';

/** The types that can be made and played now. */
export type ActivityType = 'best_option' | 'select_text' | 'transform_aspect';
