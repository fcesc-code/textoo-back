import { ActivityType } from '../activities/dtos/activity.interfaces';
import { ResultInput } from './dtos/result-input.dto';
import { AnswerDetail, Grade } from './results.interfaces';

type Given<Key extends keyof ResultInput> = NonNullable<ResultInput[Key]>;
type Option = { text: string; correct: boolean };
type Place = { start: number; end: number };
const touch = (a: Place, b: Place) => a.start <= b.end && a.end >= b.start;
const cut = (text: unknown) => String(text).slice(0, 200);

const count = (details: AnswerDetail[], value: string) =>
  details.filter((detail) => detail.value === value).length;

/** So that choosing without knowing gives nothing on average. */
function penaltyOf(options: Option[]): number {
  const right = options.filter(({ correct }) => correct).length;
  return right / (options.length - right);
}

function gradeOptions(
  questions: { id: string; options: Option[] }[],
  choices: Given<'choices'>,
) {
  const chosen = new Map(choices.map((c) => [c.question, c.option]));
  const details = questions.map(({ id, options }): AnswerDetail => {
    const option = options[chosen.get(id) ?? -1];
    const right = cut(options.find(({ correct }) => correct)?.text ?? '');
    if (!option) return { question: id, value: 'unanswered', right };
    return option.correct
      ? { question: id, value: 'correct', right }
      : { question: id, value: 'incorrect', right, given: cut(option.text) };
  });
  return {
    correct: count(details, 'correct'),
    incorrect: count(details, 'incorrect'),
    unanswered: count(details, 'unanswered'),
    details,
    penalty: questions.reduce(
      (sum, { options }, i) =>
        details[i].value === 'incorrect' ? sum + penaltyOf(options) : sum,
      0,
    ),
  };
}

/** The same rules as in the page of the game. */
function gradeSelections(
  text: string,
  fragments: any[],
  selections: Given<'selections'>,
): Grade {
  const unique = [
    ...new Map(selections.map((s) => [`${s.start}-${s.end}`, s])).values(),
  ];
  const isFragment = (s: Place) =>
    fragments.some((f) => f.start === s.start && f.end === s.end);
  const wrong = unique.filter((selection) => !isFragment(selection));
  const details = fragments.map((fragment): AnswerDetail => {
    const question = String(fragment.index);
    const { start, end } = fragment;
    const right = cut(text.slice(start, end + 1));
    if (unique.some((s) => s.start === start && s.end === end)) {
      return { question, value: 'correct', right };
    }
    const near = wrong.find((selection) => touch(selection, fragment));
    if (!near) return { question, value: 'unanswered', right };
    return {
      question,
      value: 'incorrect',
      right,
      given: cut(text.slice(near.start, near.end + 1)),
    };
  });
  return {
    correct: count(details, 'correct'),
    // Also those that are out of the fragments.
    incorrect: wrong.length,
    unanswered: count(details, 'unanswered'),
    details,
    // Otherwise, selecting everything would be the best answer. Those that
    // are nearly right already lose their own point.
    penalty: wrong.filter((s) => !fragments.some((f) => touch(s, f))).length,
  };
}

/** As in the page: the capital letters and the punctuation do not count. */
const plain = (text: string) =>
  text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[’‘´`]/g, "'")
    .replace(/[.,;:!?¡¿…«»"“”]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function gradeSentences(
  questions: { validSolutions: string[] }[],
  texts: Given<'texts'>,
): Grade {
  const given = new Map(texts.map((t) => [t.question, t.text]));
  const details = questions.map(({ validSolutions }, i): AnswerDetail => {
    const question = String(i + 1);
    const text = given.get(question) ?? '';
    const right = cut(validSolutions[0]);
    if (!plain(text)) return { question, value: 'unanswered', right };
    return validSolutions.some((valid) => plain(valid) === plain(text))
      ? { question, value: 'correct', right }
      : { question, value: 'incorrect', right, given: cut(text.trim()) };
  });
  return {
    correct: count(details, 'correct'),
    incorrect: count(details, 'incorrect'),
    unanswered: count(details, 'unanswered'),
    details,
    // Nobody writes a whole sentence right without knowing.
    penalty: 0,
  };
}

/** Never less than nothing, and with two decimals at most. */
export const pointsOf = ({ correct, penalty }: Grade, perQuestion: number) =>
  Math.round(perQuestion * Math.max(0, correct - penalty) * 100) / 100;

/** Null when this type of activity cannot be played yet. */
export function grade(activity: any, input: ResultInput): Grade | null {
  switch (activity.type) {
    case ActivityType.BEST_OPTION:
      return gradeOptions(activity.questions ?? [], input.choices ?? []);
    case ActivityType.SELECT_TEXT:
      return gradeSelections(
        activity.text,
        activity.positions ?? [],
        input.selections ?? [],
      );
    case ActivityType.TRANSFORM_ASPECT:
      return gradeSentences(activity.questions ?? [], input.texts ?? []);
    default:
      return null;
  }
}
