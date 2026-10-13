import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { User } from "./user.js";

export type ArticleStatus = "draft" | "published";

export class Article extends Model<InferAttributes<Article>, InferCreationAttributes<Article>> {
  declare id: CreationOptional<number>;
  declare authorId: number;
  declare title: string;
  declare slug: string;
  declare excerpt: string;
  declare coverImageUrl: string | null;
  declare sourceName: string | null;
  declare body: string;
  declare status: CreationOptional<ArticleStatus>;
  declare publishedAt: Date | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Article.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    authorId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "author_id" },
    title: { type: DataTypes.STRING(180), allowNull: false },
    slug: { type: DataTypes.STRING(200), allowNull: false, unique: true },
    excerpt: { type: DataTypes.TEXT, allowNull: false },
    coverImageUrl: { type: DataTypes.STRING(255), allowNull: true, field: "cover_image_url" },
    sourceName: { type: DataTypes.STRING(120), allowNull: true, field: "source_name" },
    body: { type: DataTypes.TEXT, allowNull: false },
    status: { type: DataTypes.ENUM("draft", "published"), allowNull: false, defaultValue: "draft" },
    publishedAt: { type: DataTypes.DATE, allowNull: true, field: "published_at" },
    createdAt: { type: DataTypes.DATE, field: "created_at" },
    updatedAt: { type: DataTypes.DATE, field: "updated_at" }
  },
  { sequelize, tableName: "articles", underscored: true }
);

Article.belongsTo(User, { foreignKey: "authorId", as: "author" });
User.hasMany(Article, { foreignKey: "authorId", as: "articles" });
