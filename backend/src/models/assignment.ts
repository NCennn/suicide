import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { User } from "./user.js";

export type AssignmentStatus = "active" | "closed";

export class Assignment extends Model<InferAttributes<Assignment>, InferCreationAttributes<Assignment>> {
  declare id: CreationOptional<string>;
  declare patientId: string;
  declare professionalId: string;
  declare conversationId: string;
  declare assignedBy: string | null;
  declare status: CreationOptional<AssignmentStatus>;
  declare notes: string | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Assignment.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    patientId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "patient_id" },
    professionalId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "professional_id" },
    conversationId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "conversation_id" },
    assignedBy: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true, field: "assigned_by" },
    status: { type: DataTypes.ENUM("active", "closed"), allowNull: false, defaultValue: "active" },
    notes: { type: DataTypes.TEXT, allowNull: true },
    createdAt: { type: DataTypes.DATE, field: "created_at" },
    updatedAt: { type: DataTypes.DATE, field: "updated_at" }
  },
  { sequelize, tableName: "assignments", underscored: true }
);

Assignment.belongsTo(User, { foreignKey: "patientId", as: "patient" });
Assignment.belongsTo(User, { foreignKey: "professionalId", as: "professional" });
Assignment.belongsTo(User, { foreignKey: "assignedBy", as: "assigner" });
