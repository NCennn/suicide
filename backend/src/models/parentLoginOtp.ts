import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";

export class ParentLoginOtp extends Model<InferAttributes<ParentLoginOtp>, InferCreationAttributes<ParentLoginOtp>> {
  declare id: CreationOptional<number>;
  declare userId: string;
  declare challengeId: string;
  declare phone: string;
  declare codeHash: string;
  declare codeCipher: string | null;
  declare expiresAt: Date;
  declare requestedAt: Date;
  declare attempts: CreationOptional<number>;
  declare deliveryAttempts: CreationOptional<number>;
  declare consumed: CreationOptional<boolean>;
}
ParentLoginOtp.init({
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, unique: true, field: "user_id" },
  challengeId: { type: DataTypes.STRING(36), allowNull: false, unique: true, field: "challenge_id" },
  phone: { type: DataTypes.STRING(20), allowNull: false },
  codeHash: { type: DataTypes.STRING(64), allowNull: false, field: "code_hash" },
  codeCipher: { type: DataTypes.TEXT, allowNull: true, field: "code_cipher" },
  expiresAt: { type: DataTypes.DATE, allowNull: false, field: "expires_at" },
  requestedAt: { type: DataTypes.DATE, allowNull: false, field: "requested_at" },
  attempts: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
  deliveryAttempts: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0, field: "delivery_attempts" },
  consumed: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false }
}, { sequelize, tableName: "parent_login_otps", timestamps: false });
