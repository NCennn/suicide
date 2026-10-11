import { describe, expect, it } from "vitest";
import { HttpError } from "../src/errors/httpError.js";
import { scoreBySubscale } from "../src/services/questionnaireScoringService.js";
import type { QuestionnaireQuestion } from "../src/models/index.js";

function question(id: string, subscale: string): QuestionnaireQuestion {
  return { id, subscale, minScore: 0, maxScore: 3 } as QuestionnaireQuestion;
}

describe("scoreBySubscale", () => {
  it("sums answers per subscale with the configured multiplier", () => {
    expect(
      scoreBySubscale(
        [question("q1", "depression"), question("q2", "anxiety"), question("q3", "depression")],
        [
          { questionId: "q1", value: 2 },
          { questionId: "q2", value: 1 },
          { questionId: "q3", value: 3 }
        ],
        2
      )
    ).toEqual({ depression: 10, anxiety: 2 });
  });

  it("rejects incomplete and duplicate answers", () => {
    expect(() => scoreBySubscale([question("q1", "stress")], [], 2)).toThrow(HttpError);
    expect(() =>
      scoreBySubscale(
        [question("q1", "stress"), question("q2", "stress")],
        [
          { questionId: "q1", value: 1 },
          { questionId: "q1", value: 2 }
        ],
        2
      )
    ).toThrow(HttpError);
  });

  it("rejects answers outside the question range", () => {
    expect(() => scoreBySubscale([question("q1", "stress")], [{ questionId: "q1", value: 4 }], 2)).toThrow(HttpError);
  });
});
