import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { User } from "./user.js";

export type VideoSessionStatus = "recording" | "recorded" | "failed";
export type TranscriptEngine = "on-device" | "cloud";
export type QuestionTimelineEntry = { index: number; shownAtMs: number };
export const expressionKeys = ["Senang", "Sedih", "Marah", "Netral", "Tidak terdeteksi"] as const;
// Jumlah sampel overlay (±5 per detik) per ekspresi selama rekaman.
export type ExpressionSummary = Partial<Record<(typeof expressionKeys)[number], number>>;
export const phq9Version = "phq9-id-v1";
export type Phq9Result = { version: string; answers: number[]; totalScore: number; submittedAt: string };

// Status risiko hasil tes dari model video, dapat diubah psikolog/psikiater.
export const depressionStatuses = ["tidak_krisis", "krisis", "percobaan_bunuh_diri"] as const;
export type DepressionStatus = (typeof depressionStatuses)[number];
export const depressionClasses = {
  tidak_krisis: { label: "Tidak krisis" },
  krisis: { label: "Krisis" },
  percobaan_bunuh_diri: { label: "Percobaan bunuh diri" }
} as const satisfies Record<DepressionStatus, { label: string }>;

export class VideoSession extends Model<InferAttributes<VideoSession>, InferCreationAttributes<VideoSession>> {
  declare id: CreationOptional<string>;
  declare userId: string;
  declare status: CreationOptional<VideoSessionStatus>;
  declare consentPolicyVersion: string;
  declare mimeType: string | null;
  declare durationMs: number | null;
  declare byteSize: number | null;
  declare storageKey: string | null;
  declare transcript: CreationOptional<string | null>;
  declare transcriptEngine: CreationOptional<TranscriptEngine | null>;
  declare questionSetVersion: CreationOptional<string | null>;
  declare questionTimeline: CreationOptional<QuestionTimelineEntry[] | null>;
  declare expressionSummary: CreationOptional<ExpressionSummary | null>;
  declare screeningReport: CreationOptional<object | null>;
  declare depressionStatus: CreationOptional<DepressionStatus | null>;
  declare phq9: CreationOptional<Phq9Result | null>;
  declare startedAt: CreationOptional<Date>;
  declare recordedAt: Date | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

VideoSession.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "user_id" },
    status: { type: DataTypes.ENUM("recording", "recorded", "failed"), allowNull: false, defaultValue: "recording" },
    consentPolicyVersion: { type: DataTypes.STRING(40), allowNull: false, field: "consent_policy_version" },
    mimeType: { type: DataTypes.STRING(80), allowNull: true, field: "mime_type" },
    durationMs: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true, field: "duration_ms" },
    byteSize: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true, field: "byte_size" },
    storageKey: { type: DataTypes.STRING(255), allowNull: true, field: "storage_key" },
    transcript: { type: DataTypes.TEXT("medium"), allowNull: true },
    transcriptEngine: { type: DataTypes.ENUM("on-device", "cloud"), allowNull: true, field: "transcript_engine" },
    questionSetVersion: { type: DataTypes.STRING(40), allowNull: true, field: "question_set_version" },
    questionTimeline: { type: DataTypes.JSON, allowNull: true, field: "question_timeline" },
    expressionSummary: { type: DataTypes.JSON, allowNull: true, field: "expression_summary" },
    screeningReport: { type: DataTypes.JSON, allowNull: true, field: "screening_report" },
    depressionStatus: { type: DataTypes.ENUM(...depressionStatuses), allowNull: true, field: "depression_status" },
    phq9: { type: DataTypes.JSON, allowNull: true },
    startedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW, field: "started_at" },
    recordedAt: { type: DataTypes.DATE, allowNull: true, field: "recorded_at" },
    createdAt: { type: DataTypes.DATE, field: "created_at" },
    updatedAt: { type: DataTypes.DATE, field: "updated_at" }
  },
  { sequelize, tableName: "video_sessions", underscored: true }
);

VideoSession.belongsTo(User, { foreignKey: "userId" });
User.hasMany(VideoSession, { foreignKey: "userId" });
