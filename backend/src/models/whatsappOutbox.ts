import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { ConsultationFlow, consultationStatuses, type ConsultationStatus } from "./consultationFlow.js";

export type WhatsappOutboxStatus = "pending" | "sent" | "failed";

// Antrean pesan WhatsApp ke orang tua; isi pesan disusun saat dikirim dari flowStatus (bukan teks bebas).
export class WhatsappOutbox extends Model<InferAttributes<WhatsappOutbox>, InferCreationAttributes<WhatsappOutbox>> {
  declare id: CreationOptional<number>;
  declare flowId: number;
  declare toNumber: string;
  declare flowStatus: ConsultationStatus;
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
    flowStatus: { type: DataTypes.ENUM(...consultationStatuses), allowNull: false, field: "flow_status" },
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
