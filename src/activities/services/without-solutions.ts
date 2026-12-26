/** What is known of a question that has nothing to do with its solution. */
const QUESTION = ['id', 'position', 'start', 'end', 'providedText'];

const pick = (from: any, names: string[]) =>
  Object.fromEntries(
    names.filter((name) => name in from).map((name) => [name, from[name]]),
  );

/** The activity as it is given to play it. The rest is in its solutions. */
export function withoutSolutions(document: any) {
  const { questions, ...activity } = JSON.parse(JSON.stringify(document));
  delete activity.positions;
  if (!questions) return activity;
  return {
    ...activity,
    questions: questions.map((question: any) => ({
      ...pick(question, QUESTION),
      ...(question.options
        ? {
            options: question.options.map((option: any) =>
              pick(option, ['text', 'index']),
            ),
          }
        : {}),
    })),
  };
}
