import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { VideoSession } from "./videoSession.js";
import { User } from "./user.js";

// psychologist_referral ditambahkan terakhir (migration 20261024000100) untuk catatan wajib saat dosen merujuk ke psikolog internal.
export const followUpStatuses = ["no_action", "periodic_monitoring", "external_psychologist", "psychiatrist_referral", "completed", "psychologist_referral"] as const;
export type FollowUpStatus = (typeof followUpStatuses)[number];

export class FollowUpNote extends Model<InferAttributes<FollowUpNote>, InferCreationAttributes<FollowUpNote>> {
  declare id: CreationOptional<number>;
  declare videoSessionId: number;
  declare patientId: number;
  declare authorId: number;
  declare status: FollowUpStatus;
  declare note: string;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

FollowUpNote.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    videoSessionId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "video_session_id" },
    patientId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "patient_id" },
    authorId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "author_id" },
    status: { type: DataTypes.ENUM(...followUpStatuses), allowNull: false, defaultValue: "no_action" },
    note: { type: DataTypes.TEXT, allowNull: false },
    createdAt: { type: DataTypes.DATE, field: "created_at" },
    updatedAt: { type: DataTypes.DATE, field: "updated_at" }
  },
  { sequelize, tableName: "follow_up_notes", underscored: true }
);

FollowUpNote.belongsTo(VideoSession, { foreignKey: "videoSessionId" });
FollowUpNote.belongsTo(User, { foreignKey: "authorId", as: "author" });
