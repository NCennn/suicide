import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { QuestionnaireVersion } from "./questionnaireVersion.js";

export class QuestionnaireQuestion extends Model<InferAttributes<QuestionnaireQuestion>, InferCreationAttributes<QuestionnaireQuestion>> {
  declare id: CreationOptional<string>;
  declare versionId: string;
  declare itemNumber: number;
  declare prompt: string;
  declare subscale: string;
  declare minScore: number;
  declare maxScore: number;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

QuestionnaireQuestion.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    versionId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "version_id" },
    itemNumber: { type: DataTypes.INTEGER, allowNull: false, field: "item_number" },
    prompt: { type: DataTypes.TEXT, allowNull: false },
    subscale: { type: DataTypes.STRING(40), allowNull: false },
    minScore: { type: DataTypes.INTEGER, allowNull: false, field: "min_score" },
    maxScore: { type: DataTypes.INTEGER, allowNull: false, field: "max_score" },
    createdAt: { type: DataTypes.DATE, field: "created_at" },
    updatedAt: { type: DataTypes.DATE, field: "updated_at" }
  },
  { sequelize, tableName: "questionnaire_questions", underscored: true }
);

QuestionnaireQuestion.belongsTo(QuestionnaireVersion, { foreignKey: "versionId" });
QuestionnaireVersion.hasMany(QuestionnaireQuestion, { foreignKey: "versionId", as: "questions" });
