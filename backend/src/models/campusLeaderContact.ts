import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";

export const campusLeaderLevels = ["rector", "dean", "head_of_program"] as const;
export type CampusLeaderLevel = (typeof campusLeaderLevels)[number];

// Penerima WhatsApp setara orang tua (kontak, bukan akun login): rektorat = semua mahasiswa, dekan = fakultasnya, kaprodi = prodinya.
export class CampusLeaderContact extends Model<InferAttributes<CampusLeaderContact>, InferCreationAttributes<CampusLeaderContact>> {
  declare id: CreationOptional<number>;
  declare name: string;
  declare level: CampusLeaderLevel;
  declare faculty: string | null;
  declare studyProgram: string | null;
  declare whatsapp: string;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

CampusLeaderContact.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
    level: { type: DataTypes.ENUM(...campusLeaderLevels), allowNull: false },
    faculty: { type: DataTypes.STRING(160), allowNull: true },
    studyProgram: { type: DataTypes.STRING(160), allowNull: true, field: "study_program" },
    whatsapp: { type: DataTypes.STRING(20), allowNull: false },
    createdAt: { type: DataTypes.DATE, field: "created_at" },
    updatedAt: { type: DataTypes.DATE, field: "updated_at" }
  },
  { sequelize, tableName: "campus_leader_contacts", underscored: true }
);
