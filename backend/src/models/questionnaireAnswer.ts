import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { QuestionnaireQuestion } from "./questionnaireQuestion.js";
import { QuestionnaireSession } from "./questionnaireSession.js";

export class QuestionnaireAnswer extends Model<InferAttributes<QuestionnaireAnswer>, InferCreationAttributes<QuestionnaireAnswer>> {
  declare id: CreationOptional<string>;
  declare sessionId: string;
  declare questionId: string;
  declare value: number;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

QuestionnaireAnswer.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    sessionId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "session_id" },
    questionId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "question_id" },
    value: { type: DataTypes.INTEGER, allowNull: false },
    createdAt: { type: DataTypes.DATE, field: "created_at" },
    updatedAt: { type: DataTypes.DATE, field: "updated_at" }
  },
  { sequelize, tableName: "questionnaire_answers", underscored: true }
);

QuestionnaireAnswer.belongsTo(QuestionnaireSession, { foreignKey: "sessionId" });
QuestionnaireSession.hasMany(QuestionnaireAnswer, { foreignKey: "sessionId", as: "answers" });
QuestionnaireAnswer.belongsTo(QuestionnaireQuestion, { foreignKey: "questionId" });
