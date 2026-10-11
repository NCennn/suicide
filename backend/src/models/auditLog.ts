import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { User } from "./user.js";

export class AuditLog extends Model<InferAttributes<AuditLog>, InferCreationAttributes<AuditLog>> {
  declare id: CreationOptional<string>;
  declare actorUserId: string | null;
  declare action: string;
  declare targetType: string | null;
  declare targetId: string | null;
  declare metadata: Record<string, unknown> | null;
  declare createdAt: CreationOptional<Date>;
}

AuditLog.init(
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true, primaryKey: true
    },
    actorUserId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true,
      field: "actor_user_id"
    },
    action: {
      type: DataTypes.STRING(80),
      allowNull: false
    },
    targetType: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "target_type"
    },
    targetId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true,
      field: "target_id"
    },
    metadata: {
      type: DataTypes.JSON,
      allowNull: true
    },
    createdAt: {
      type: DataTypes.DATE,
      field: "created_at"
    }
  },
  {
    sequelize,
    tableName: "audit_logs",
    updatedAt: false,
    underscored: true
  }
);

AuditLog.belongsTo(User, { foreignKey: "actorUserId" });
