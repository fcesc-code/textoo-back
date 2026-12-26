import {
  SupportedLanguages,
  VARIETIES,
} from '../../shared/interfaces/global.interfaces';
import { ActivityType } from '../dtos/activity.interfaces';

/** A place inside a tag would break the text when something is put there. */
const isInsideTag = (text: string, place: number) => {
  const before = text.slice(0, place);
  return before.lastIndexOf('<') > before.lastIndexOf('>');
};

const problemOfQuestions = (text: string, questions: any[]) => {
  const ids = new Set(questions.map(({ id }) => id));
  if (ids.size !== questions.length) return 'Two questions have the same id';
  for (const { id, position, options } of questions) {
    if (position > text.length || isInsideTag(text, position)) {
      return `Question ${id} is not in the text`;
    }
    if (!options.some(({ correct }: { correct: boolean }) => correct)) {
      return `Question ${id} has no correct option`;
    }
  }
  return null;
};

const problemOfFragments = (text: string, fragments: any[]) => {
  const sorted = [...fragments].sort((a, b) => a.start - b.start);
  let last = 0;
  for (const { start, end } of sorted) {
    if (start >= end || end > text.length) {
      return `The fragment ${start}-${end} is not in the text`;
    }
    if (start < last) return `The fragment ${start}-${end} is repeated`;
    last = end;
  }
  return null;
};

/** Why an activity could not be played, or null. The shape is already right. */
export function activityProblem({
  type,
  text,
  questions,
  positions,
  language,
  variety,
}: any): string | null {
  if (variety && !VARIETIES[language as SupportedLanguages]?.includes(variety))
    return 'This variety is of another language';
  switch (type) {
    case ActivityType.BEST_OPTION:
      return problemOfQuestions(text, questions);
    case ActivityType.SELECT_TEXT:
      return problemOfFragments(text, positions);
    case ActivityType.TRANSFORM_ASPECT:
      return problemOfFragments(text, questions);
    default:
      return null;
  }
}
