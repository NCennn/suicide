import { DataTypes, Model, type InferAttributes, type InferCreationAttributes, type CreationOptional } from "sequelize";
import { sequelize } from "../config/database.js";

export const roles = ["patient", "psychologist", "external_psychologist", "psychiatrist", "psychiatric_nurse", "parent", "admin"] as const;
export type Role = (typeof roles)[number];
export type UserStatus = "active" | "inactive";

export class User extends Model<InferAttributes<User>, InferCreationAttributes<User>> {
  declare id: CreationOptional<string>;
  declare email: string;
  declare passwordHash: string;
  // Salinan terenkripsi AES-256-GCM agar admin dapat melihat password non-admin yang dibuat/diubah.
  declare passwordEncrypted: CreationOptional<string | null>;
  // Akun profesional buatan admin: wajib ganti password sebelum bisa memakai platform.
  declare mustChangePassword: CreationOptional<boolean>;
  // Video panduan peran sudah ditutup sekali; dashboard tidak lagi membukanya otomatis.
  declare tutorialSeen: CreationOptional<boolean>;
  declare fullName: string;
  // Hanya profesional: tujuan notifikasi WhatsApp (pasien baru, pesan belum dibaca); null = tidak dikirim.
  declare whatsapp: CreationOptional<string | null>;
  declare role: Role;
  declare status: CreationOptional<UserStatus>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

User.init(
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true, primaryKey: true
    },
    email: {
      type: DataTypes.STRING(254),
      allowNull: false,
      unique: true
    },
    passwordHash: {
      type: DataTypes.STRING(255),
      allowNull: false,
      field: "password_hash"
    },
    passwordEncrypted: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "password_encrypted"
    },
    mustChangePassword: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: "must_change_password"
    },
    tutorialSeen: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: "tutorial_seen"
    },
    fullName: {
      type: DataTypes.STRING(120),
      allowNull: false,
      field: "full_name"
    },
    whatsapp: {
      type: DataTypes.STRING(20),
      allowNull: true
    },
    role: {
      type: DataTypes.ENUM(...roles),
      allowNull: false
    },
    status: {
      type: DataTypes.ENUM("active", "inactive"),
      allowNull: false,
      defaultValue: "active"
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
    tableName: "users",
    underscored: true
  }
);
