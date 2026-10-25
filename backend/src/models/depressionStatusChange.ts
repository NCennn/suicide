import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { depressionStatuses, type DepressionStatus } from "./consultationFlow.js";
import { User } from "./user.js";

// Perubahan status depresi oleh psikolog internal, psikolog, atau psikiater; satu baris = satu laporan peninjauan (Docs/06 keputusan P).
export class DepressionStatusChange extends Model<InferAttributes<DepressionStatusChange>, InferCreationAttributes<DepressionStatusChange>> {
  declare id: CreationOptional<number>;
  declare flowId: number;
  declare fromStatus: DepressionStatus;
  declare toStatus: DepressionStatus;
  // Alasan wajib dari profesional; NULL hanya untuk perubahan sebelum alasan diwajibkan (dipindahkan dari audit_logs).
  declare note: string | null;
  declare changedBy: number;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

DepressionStatusChange.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    flowId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "flow_id" },
    fromStatus: { type: DataTypes.ENUM(...depressionStatuses), allowNull: false, field: "from_status" },
    toStatus: { type: DataTypes.ENUM(...depressionStatuses), allowNull: false, field: "to_status" },
    note: { type: DataTypes.TEXT, allowNull: true },
    changedBy: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "changed_by" },
    createdAt: { type: DataTypes.DATE, field: "created_at" },
    updatedAt: { type: DataTypes.DATE, field: "updated_at" }
  },
  { sequelize, tableName: "depression_status_changes", underscored: true }
);

DepressionStatusChange.belongsTo(User, { foreignKey: "changedBy", as: "professional" });
