import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { Conversation } from "./conversation.js";
import { User } from "./user.js";

export class Message extends Model<InferAttributes<Message>, InferCreationAttributes<Message>> {
  declare id: CreationOptional<string>;
  declare conversationId: string;
  declare senderId: string;
  declare body: string;
  declare clientMessageId: string | null;
  declare createdAt: CreationOptional<Date>;
}

Message.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    conversationId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "conversation_id" },
    senderId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "sender_id" },
    body: { type: DataTypes.TEXT, allowNull: false },
    clientMessageId: { type: DataTypes.STRING(80), allowNull: true, unique: true, field: "client_message_id" },
    createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW, field: "created_at" }
  },
  { sequelize, tableName: "messages", underscored: true, updatedAt: false }
);

Message.belongsTo(Conversation, { foreignKey: "conversationId" });
Message.belongsTo(User, { foreignKey: "senderId" });
