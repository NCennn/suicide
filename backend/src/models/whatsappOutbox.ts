import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { depressionStatuses, type DepressionStatus, VideoSession } from "./videoSession.js";

export type WhatsappOutboxStatus = "pending" | "sent" | "failed";
export type WhatsappRecipient = "parent" | "professional";
// screening = hasil skrining atau perubahan status ke orang tua; new_patient dan unread_message = notifikasi ke profesional.
export type WhatsappOutboxKind = "screening" | "new_patient" | "unread_message";

// Antrean pesan WhatsApp ke orang tua dan profesional; isi pesan disusun saat dikirim (bukan teks bebas).
export class WhatsappOutbox extends Model<InferAttributes<WhatsappOutbox>, InferCreationAttributes<WhatsappOutbox>> {
  declare id: CreationOptional<number>;
  declare videoSessionId: CreationOptional<number | null>;
  declare toNumber: string;
  declare recipient: CreationOptional<WhatsappRecipient>;
  declare kind: CreationOptional<WhatsappOutboxKind>;
  // Profesional penerima dan percakapan yang belum dibaca (hanya pesan ke profesional).
  declare userId: CreationOptional<number | null>;
  declare conversationId: CreationOptional<number | null>;
  declare depressionStatus: CreationOptional<DepressionStatus | null>;
  declare withReport: CreationOptional<boolean>;
  // Pesan perubahan status risiko: laporan peninjauan perubahan ini.
  declare statusChangeId: CreationOptional<number | null>;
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
    videoSessionId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true, field: "video_session_id" },
    toNumber: { type: DataTypes.STRING(20), allowNull: false, field: "to_number" },
    recipient: { type: DataTypes.ENUM("parent", "professional"), allowNull: false, defaultValue: "parent" },
    kind: { type: DataTypes.ENUM("screening", "new_patient", "unread_message"), allowNull: false, defaultValue: "screening" },
    userId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true, field: "user_id" },
    conversationId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true, field: "conversation_id" },
    depressionStatus: { type: DataTypes.ENUM(...depressionStatuses), allowNull: true, field: "depression_status" },
    withReport: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: "with_report" },
    statusChangeId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true, field: "status_change_id" },
    status: { type: DataTypes.ENUM("pending", "sent", "failed"), allowNull: false, defaultValue: "pending" },
    attempts: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    lastError: { type: DataTypes.STRING(255), allowNull: true, field: "last_error" },
    sentAt: { type: DataTypes.DATE, allowNull: true, field: "sent_at" },
    createdAt: { type: DataTypes.DATE, field: "created_at" },
    updatedAt: { type: DataTypes.DATE, field: "updated_at" }
  },
  { sequelize, tableName: "whatsapp_outbox", underscored: true }
);

WhatsappOutbox.belongsTo(VideoSession, { foreignKey: "videoSessionId" });
