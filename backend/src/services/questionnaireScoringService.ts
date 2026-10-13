import { HttpError } from "../errors/httpError.js";
import type { QuestionnaireQuestion } from "../models/index.js";

export type ScoreAnswer = {
  questionId: number | string;
  value: number;
};

export function scoreBySubscale(questions: QuestionnaireQuestion[], answers: ScoreAnswer[], multiplier: number): Record<string, number> {
  if (answers.length !== questions.length) {
    throw new HttpError(400, "INCOMPLETE_ANSWERS", "All questionnaire items must be answered");
  }

  // Kunci berupa string agar ID angka dari MySQL dan dari klien selalu cocok.
  const questionById = new Map(questions.map((question) => [String(question.id), question]));
  const seen = new Set<string>();
  const scores: Record<string, number> = {};

  for (const answer of answers) {
    const key = String(answer.questionId);
    const question = questionById.get(key);
    if (!question || seen.has(key)) {
      throw new HttpError(400, "INVALID_ANSWERS", "Answers do not match the active questionnaire");
    }
    if (answer.value < question.minScore || answer.value > question.maxScore) {
      throw new HttpError(400, "INVALID_ANSWER_VALUE", "Answer value is out of range");
    }
    scores[question.subscale] = (scores[question.subscale] ?? 0) + answer.value * multiplier;
    seen.add(key);
  }

  return scores;
}
