import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";

export type QuestionnaireStatus = "draft" | "active" | "retired";

export class QuestionnaireVersion extends Model<InferAttributes<QuestionnaireVersion>, InferCreationAttributes<QuestionnaireVersion>> {
  declare id: CreationOptional<string>;
  declare code: string;
  declare title: string;
  declare status: QuestionnaireStatus;
  declare instrumentVersion: string;
  declare scoringVersion: string;
  declare scoringConfig: Record<string, unknown>;
  declare disclaimer: string;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

QuestionnaireVersion.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    code: { type: DataTypes.STRING(80), allowNull: false },
    title: { type: DataTypes.STRING(160), allowNull: false },
    status: { type: DataTypes.ENUM("draft", "active", "retired"), allowNull: false, defaultValue: "draft" },
    instrumentVersion: { type: DataTypes.STRING(80), allowNull: false, field: "instrument_version" },
    scoringVersion: { type: DataTypes.STRING(80), allowNull: false, field: "scoring_version" },
    scoringConfig: { type: DataTypes.JSON, allowNull: false, field: "scoring_config" },
    disclaimer: { type: DataTypes.TEXT, allowNull: false },
    createdAt: { type: DataTypes.DATE, field: "created_at" },
    updatedAt: { type: DataTypes.DATE, field: "updated_at" }
  },
  { sequelize, tableName: "questionnaire_versions", underscored: true }
);
