import { HttpError } from "../errors/httpError.js";

export type SubmitAnswersInput = {
  answers: Array<{
    questionId: string;
    value: number;
  }>;
};

export function validateSubmitAnswers(body: unknown): SubmitAnswersInput {
  if (!body || typeof body !== "object") {
    throw new HttpError(400, "VALIDATION_ERROR", "Request body is invalid");
  }
  const answers = (body as Record<string, unknown>).answers;
  if (!Array.isArray(answers)) {
    throw new HttpError(400, "VALIDATION_ERROR", "answers must be an array");
  }
  return {
    answers: answers.map((answer) => {
      if (!answer || typeof answer !== "object") {
        throw new HttpError(400, "VALIDATION_ERROR", "answer is invalid");
      }
      const record = answer as Record<string, unknown>;
      if (typeof record.questionId !== "string" || !record.questionId) {
        throw new HttpError(400, "VALIDATION_ERROR", "questionId is required");
      }
      const value = record.value;
      if (typeof value !== "number" || !Number.isInteger(value)) {
        throw new HttpError(400, "VALIDATION_ERROR", "answer value must be an integer");
      }
      return { questionId: record.questionId, value };
    })
  };
}
