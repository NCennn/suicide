import { HttpError } from "../errors/httpError.js";
import type { QuestionnaireQuestion } from "../models/index.js";

export type ScoreAnswer = {
  questionId: string;
  value: number;
};

export function scoreBySubscale(questions: QuestionnaireQuestion[], answers: ScoreAnswer[], multiplier: number): Record<string, number> {
  if (answers.length !== questions.length) {
    throw new HttpError(400, "INCOMPLETE_ANSWERS", "All questionnaire items must be answered");
  }

  const questionById = new Map(questions.map((question) => [question.id, question]));
  const seen = new Set<string>();
  const scores: Record<string, number> = {};

  for (const answer of answers) {
    const question = questionById.get(answer.questionId);
    if (!question || seen.has(answer.questionId)) {
      throw new HttpError(400, "INVALID_ANSWERS", "Answers do not match the active questionnaire");
    }
    if (answer.value < question.minScore || answer.value > question.maxScore) {
      throw new HttpError(400, "INVALID_ANSWER_VALUE", "Answer value is out of range");
    }
    scores[question.subscale] = (scores[question.subscale] ?? 0) + answer.value * multiplier;
    seen.add(answer.questionId);
  }

  return scores;
}
