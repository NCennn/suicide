import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { QuestionnaireSession } from "./questionnaireSession.js";
import { QuestionnaireVersion } from "./questionnaireVersion.js";
import { User } from "./user.js";

export class QuestionnaireReport extends Model<InferAttributes<QuestionnaireReport>, InferCreationAttributes<QuestionnaireReport>> {
  declare id: CreationOptional<string>;
  declare sessionId: string;
  declare userId: string;
  declare versionId: string;
  declare status: CreationOptional<"completed">;
  declare scoringVersion: string;
  declare scores: Record<string, number>;
  declare limitations: string;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

QuestionnaireReport.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    sessionId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, unique: true, field: "session_id" },
    userId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "user_id" },
    versionId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "version_id" },
    status: { type: DataTypes.ENUM("completed"), allowNull: false, defaultValue: "completed" },
    scoringVersion: { type: DataTypes.STRING(80), allowNull: false, field: "scoring_version" },
    scores: { type: DataTypes.JSON, allowNull: false },
    limitations: { type: DataTypes.TEXT, allowNull: false },
    createdAt: { type: DataTypes.DATE, field: "created_at" },
    updatedAt: { type: DataTypes.DATE, field: "updated_at" }
  },
  { sequelize, tableName: "questionnaire_reports", underscored: true }
);

QuestionnaireReport.belongsTo(QuestionnaireSession, { foreignKey: "sessionId" });
QuestionnaireReport.belongsTo(User, { foreignKey: "userId" });
QuestionnaireReport.belongsTo(QuestionnaireVersion, { foreignKey: "versionId" });
