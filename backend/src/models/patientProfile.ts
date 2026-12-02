import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { User } from "./user.js";

export class PatientProfile extends Model<InferAttributes<PatientProfile>, InferCreationAttributes<PatientProfile>> {
  declare id: CreationOptional<string>;
  declare userId: string;
  declare studentId: string | null;
  declare university: CreationOptional<string | null>;
  declare faculty: CreationOptional<string | null>;
  declare studyProgram: CreationOptional<string | null>;
  declare sex: CreationOptional<"male" | "female" | null>;
  declare phone: CreationOptional<string | null>;
  declare age: CreationOptional<number | null>;
  declare activity: CreationOptional<string | null>;
  declare parentWhatsapp: CreationOptional<string | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

PatientProfile.init(
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true, primaryKey: true
    },
    userId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      unique: true,
      field: "user_id"
    },
    studentId: {
      type: DataTypes.STRING(64),
      allowNull: true,
      unique: true,
      field: "student_id"
    },
    university: {
      type: DataTypes.STRING(160),
      allowNull: true
    },
    // Teks bebas; menentukan dekan/kaprodi penerima WhatsApp (dicocokkan tanpa membedakan huruf besar-kecil oleh collation MySQL).
    faculty: {
      type: DataTypes.STRING(160),
      allowNull: true
    },
    studyProgram: {
      type: DataTypes.STRING(160),
      allowNull: true,
      field: "study_program"
    },
    sex: {
      type: DataTypes.ENUM("male", "female"),
      allowNull: true
    },
    phone: {
      type: DataTypes.STRING(32),
      allowNull: true
    },
    age: {
      type: DataTypes.TINYINT.UNSIGNED,
      allowNull: true
    },
    activity: {
      type: DataTypes.STRING(255),
      allowNull: true
    },
    // Wajib untuk pasien (divalidasi di aplikasi); null hanya untuk akun lama/Google yang belum melengkapi.
    parentWhatsapp: {
      type: DataTypes.STRING(20),
      allowNull: true,
      field: "parent_whatsapp"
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
    tableName: "patient_profiles",
    underscored: true
  }
);

PatientProfile.belongsTo(User, { foreignKey: "userId" });
User.hasOne(PatientProfile, { foreignKey: "userId" });
