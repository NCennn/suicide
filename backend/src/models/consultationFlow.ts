import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { VideoSession } from "./videoSession.js";
import { User } from "./user.js";

// "lecturer_then_psychologist" juga mencakup rujukan lanjutan ke psikolog dan psikiater (nama dipertahankan agar data lama tidak perlu dimigrasi).
// "with_psychologist" = tahap psikolog internal; "with_external_psychologist" = tahap psikolog.
export const consultationTracks = ["lecturer_only", "lecturer_then_psychologist"] as const;
export type ConsultationTrack = (typeof consultationTracks)[number];
export const consultationStatuses = ["with_lecturer", "with_psychologist", "with_external_psychologist", "with_psychiatrist", "completed"] as const;
export type ConsultationStatus = (typeof consultationStatuses)[number];
// Status risiko hasil tes dari model video, dapat diubah psikolog/psikiater. Nama "depression" dipertahankan dari Kalbu.
export const depressionStatuses = ["tidak_krisis", "krisis", "percobaan_bunuh_diri"] as const;
export type DepressionStatus = (typeof depressionStatuses)[number];

// Kunci = kelas laporan model (multimodal_runtime.py LABELS). Semua ke dosen dulu; krisis dan percobaan bunuh diri boleh lanjut ke psikolog
// setelah rekomendasi dosen (keputusan pemilik proyek 2026-11-03).
export const depressionClasses = {
  tidak_krisis: { label: "Tidak krisis", track: "lecturer_only" },
  krisis: { label: "Krisis", track: "lecturer_then_psychologist" },
  percobaan_bunuh_diri: { label: "Percobaan bunuh diri", track: "lecturer_then_psychologist" }
} as const satisfies Record<DepressionStatus, { label: string; track: ConsultationTrack }>;

export class ConsultationFlow extends Model<InferAttributes<ConsultationFlow>, InferCreationAttributes<ConsultationFlow>> {
  declare id: CreationOptional<number>;
  declare videoSessionId: number;
  declare patientId: number;
  declare track: ConsultationTrack;
  declare status: CreationOptional<ConsultationStatus>;
  declare depressionStatus: CreationOptional<DepressionStatus | null>;
  declare recommendedBy: CreationOptional<number | null>;
  declare recommendedAt: CreationOptional<Date | null>;
  declare externalPsychologistRecommendedBy: CreationOptional<number | null>;
  declare externalPsychologistRecommendedAt: CreationOptional<Date | null>;
  declare psychiatristRecommendedBy: CreationOptional<number | null>;
  declare psychiatristRecommendedAt: CreationOptional<Date | null>;
  declare completedBy: CreationOptional<number | null>;
  declare completedAt: CreationOptional<Date | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

ConsultationFlow.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    videoSessionId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, unique: true, field: "video_session_id" },
    patientId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, field: "patient_id" },
    track: { type: DataTypes.ENUM(...consultationTracks), allowNull: false },
    status: { type: DataTypes.ENUM(...consultationStatuses), allowNull: false, defaultValue: "with_lecturer" },
    depressionStatus: { type: DataTypes.ENUM(...depressionStatuses), allowNull: true, field: "depression_status" },
    recommendedBy: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true, field: "recommended_by" },
    recommendedAt: { type: DataTypes.DATE, allowNull: true, field: "recommended_at" },
    externalPsychologistRecommendedBy: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true, field: "external_psychologist_recommended_by" },
    externalPsychologistRecommendedAt: { type: DataTypes.DATE, allowNull: true, field: "external_psychologist_recommended_at" },
    psychiatristRecommendedBy: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true, field: "psychiatrist_recommended_by" },
    psychiatristRecommendedAt: { type: DataTypes.DATE, allowNull: true, field: "psychiatrist_recommended_at" },
    completedBy: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true, field: "completed_by" },
    completedAt: { type: DataTypes.DATE, allowNull: true, field: "completed_at" },
    createdAt: { type: DataTypes.DATE, field: "created_at" },
    updatedAt: { type: DataTypes.DATE, field: "updated_at" }
  },
  { sequelize, tableName: "consultation_flows", underscored: true }
);

ConsultationFlow.belongsTo(VideoSession, { foreignKey: "videoSessionId" });
ConsultationFlow.belongsTo(User, { foreignKey: "patientId", as: "patient" });
