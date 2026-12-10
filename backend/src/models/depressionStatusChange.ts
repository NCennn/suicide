import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { depressionStatuses, type DepressionStatus, VideoSession } from "./videoSession.js";
import { User } from "./user.js";

// Perubahan status risiko oleh psikolog atau psikiater; satu baris = satu laporan peninjauan.
export class DepressionStatusChange extends Model<InferAttributes<DepressionStatusChange>, InferCreationAttributes<DepressionStatusChange>> {
  declare id: CreationOptional<number>;
  declare videoSessionId: number;
  declare fromStatus: DepressionStatus;
  declare toStatus: DepressionStatus;
  // Alasan wajib dari profesional; NULL hanya untuk catatan lama sebelum alasan diwajibkan.
  declare note: string | null;
  declare changedBy: number;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

DepressionStatusChange.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    videoSessionId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "video_session_id" },
    fromStatus: { type: DataTypes.ENUM(...depressionStatuses), allowNull: false, field: "from_status" },
    toStatus: { type: DataTypes.ENUM(...depressionStatuses), allowNull: false, field: "to_status" },
    note: { type: DataTypes.TEXT, allowNull: true },
    changedBy: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "changed_by" },
    createdAt: { type: DataTypes.DATE, field: "created_at" },
    updatedAt: { type: DataTypes.DATE, field: "updated_at" }
  },
  { sequelize, tableName: "depression_status_changes", underscored: true }
);

DepressionStatusChange.belongsTo(VideoSession, { foreignKey: "videoSessionId" });
DepressionStatusChange.belongsTo(User, { foreignKey: "changedBy", as: "professional" });
