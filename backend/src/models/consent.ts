import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { User } from "./user.js";

export type ConsentType = "questionnaire" | "video" | "communication";
export type ConsentStatus = "granted" | "withdrawn";

export class Consent extends Model<InferAttributes<Consent>, InferCreationAttributes<Consent>> {
  declare id: CreationOptional<string>;
  declare userId: string;
  declare type: ConsentType;
  declare policyVersion: string;
  declare status: ConsentStatus;
  declare decidedAt: CreationOptional<Date>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Consent.init(
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true, primaryKey: true
    },
    userId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      field: "user_id"
    },
    type: {
      type: DataTypes.ENUM("questionnaire", "video", "communication"),
      allowNull: false
    },
    policyVersion: {
      type: DataTypes.STRING(40),
      allowNull: false,
      field: "policy_version"
    },
    status: {
      type: DataTypes.ENUM("granted", "withdrawn"),
      allowNull: false
    },
    decidedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      field: "decided_at"
    },
    createdAt: {
      type: DataTypes.DATE,
      field: "created_at"
    },
    updatedAt: {
      type: DataTypes.DATE,
      field: "updated_at"
    }
  },
  {
    sequelize,
    tableName: "consents",
    underscored: true
  }
);

Consent.belongsTo(User, { foreignKey: "userId" });
User.hasMany(Consent, { foreignKey: "userId" });
