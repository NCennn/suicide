import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { ConsultationFlow, consultationStatuses, depressionStatuses, type ConsultationStatus, type DepressionStatus } from "./consultationFlow.js";

export type WhatsappOutboxStatus = "pending" | "sent" | "failed";
export type WhatsappRecipient = "parent" | "campus_leader";

// Antrean pesan WhatsApp ke orang tua dan pimpinan kampus; isi pesan disusun saat dikirim dari snapshot tahap/status (bukan teks bebas).
export class WhatsappOutbox extends Model<InferAttributes<WhatsappOutbox>, InferCreationAttributes<WhatsappOutbox>> {
  declare id: CreationOptional<number>;
  declare flowId: number;
  declare toNumber: string;
  declare recipient: CreationOptional<WhatsappRecipient>;
  declare flowStatus: ConsultationStatus;
  declare depressionStatus: CreationOptional<DepressionStatus | null>;
  declare withReport: CreationOptional<boolean>;
  declare status: CreationOptional<WhatsappOutboxStatus>;
  declare attempts: CreationOptional<number>;
  declare lastError: CreationOptional<string | null>;
  declare sentAt: CreationOptional<Date | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

WhatsappOutbox.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    flowId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "flow_id" },
    toNumber: { type: DataTypes.STRING(20), allowNull: false, field: "to_number" },
    recipient: { type: DataTypes.ENUM("parent", "campus_leader"), allowNull: false, defaultValue: "parent" },
    flowStatus: { type: DataTypes.ENUM(...consultationStatuses), allowNull: false, field: "flow_status" },
    depressionStatus: { type: DataTypes.ENUM(...depressionStatuses), allowNull: true, field: "depression_status" },
    withReport: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: "with_report" },
    status: { type: DataTypes.ENUM("pending", "sent", "failed"), allowNull: false, defaultValue: "pending" },
    attempts: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    lastError: { type: DataTypes.STRING(255), allowNull: true, field: "last_error" },
    sentAt: { type: DataTypes.DATE, allowNull: true, field: "sent_at" },
    createdAt: { type: DataTypes.DATE, field: "created_at" },
    updatedAt: { type: DataTypes.DATE, field: "updated_at" }
  },
  { sequelize, tableName: "whatsapp_outbox", underscored: true }
);

WhatsappOutbox.belongsTo(ConsultationFlow, { foreignKey: "flowId" });
