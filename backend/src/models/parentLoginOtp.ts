import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { User } from "./user.js";

export class ParentLoginOtp extends Model<InferAttributes<ParentLoginOtp>, InferCreationAttributes<ParentLoginOtp>> {
  declare id: CreationOptional<number>;
  declare userId: number;
  declare phone: string;
  declare nonce: string | null;
  declare expiresAt: Date;
  declare requestedAt: Date;
  declare lockedUntil: CreationOptional<Date | null>;
  declare attempts: CreationOptional<number>;
  declare deliveryAttempts: CreationOptional<number>;
  declare sentAt: CreationOptional<Date | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

ParentLoginOtp.init({
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, unique: true, field: "user_id" },
  phone: { type: DataTypes.STRING(20), allowNull: false },
  nonce: { type: DataTypes.STRING(64), allowNull: true },
  expiresAt: { type: DataTypes.DATE, allowNull: false, field: "expires_at" },
  requestedAt: { type: DataTypes.DATE, allowNull: false, field: "requested_at" },
  lockedUntil: { type: DataTypes.DATE, allowNull: true, field: "locked_until" },
  attempts: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
  deliveryAttempts: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0, field: "delivery_attempts" },
  sentAt: { type: DataTypes.DATE, allowNull: true, field: "sent_at" },
  createdAt: { type: DataTypes.DATE, field: "created_at" },
  updatedAt: { type: DataTypes.DATE, field: "updated_at" }
}, { sequelize, tableName: "parent_login_otps", underscored: true });
ParentLoginOtp.belongsTo(User, { foreignKey: "userId" });
