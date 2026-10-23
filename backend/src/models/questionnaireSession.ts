import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { QuestionnaireVersion } from "./questionnaireVersion.js";
import { User } from "./user.js";

export type QuestionnaireSessionStatus = "in_progress" | "completed";

export class QuestionnaireSession extends Model<InferAttributes<QuestionnaireSession>, InferCreationAttributes<QuestionnaireSession>> {
  declare id: CreationOptional<string>;
  declare userId: string;
  declare versionId: string;
  // Rekaman video tahap 1 dari tes yang sama; NULL hanya untuk sesi lama sebelum tes terpadu.
  declare videoSessionId: CreationOptional<string | null>;
  declare status: CreationOptional<QuestionnaireSessionStatus>;
  declare startedAt: CreationOptional<Date>;
  declare submittedAt: Date | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

QuestionnaireSession.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "user_id" },
    versionId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "version_id" },
    videoSessionId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true, unique: true, field: "video_session_id" },
    status: { type: DataTypes.ENUM("in_progress", "completed"), allowNull: false, defaultValue: "in_progress" },
    startedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW, field: "started_at" },
    submittedAt: { type: DataTypes.DATE, allowNull: true, field: "submitted_at" },
    createdAt: { type: DataTypes.DATE, field: "created_at" },
    updatedAt: { type: DataTypes.DATE, field: "updated_at" }
  },
  { sequelize, tableName: "questionnaire_sessions", underscored: true }
);

QuestionnaireSession.belongsTo(User, { foreignKey: "userId" });
QuestionnaireSession.belongsTo(QuestionnaireVersion, { foreignKey: "versionId" });
