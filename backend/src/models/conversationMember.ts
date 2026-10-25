import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { Conversation } from "./conversation.js";
import { User } from "./user.js";

export class ConversationMember extends Model<InferAttributes<ConversationMember>, InferCreationAttributes<ConversationMember>> {
  declare id: CreationOptional<string>;
  declare conversationId: string;
  declare userId: string;
  declare joinedAt: CreationOptional<Date>;
  // Terakhir membuka percakapan (GET pesan terbaru); null = belum pernah, dihitung sejak joinedAt.
  declare lastReadAt: CreationOptional<Date | null>;
}

ConversationMember.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    conversationId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "conversation_id" },
    userId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "user_id" },
    joinedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW, field: "joined_at" },
    lastReadAt: { type: DataTypes.DATE, allowNull: true, field: "last_read_at" }
  },
  { sequelize, tableName: "conversation_members", underscored: true, timestamps: false }
);

ConversationMember.belongsTo(Conversation, { foreignKey: "conversationId" });
ConversationMember.belongsTo(User, { foreignKey: "userId" });
Conversation.hasMany(ConversationMember, { foreignKey: "conversationId" });
