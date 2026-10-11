import { Sequelize } from "sequelize";
import { env } from "./env.js";

export const sequelize = new Sequelize(env.databaseUrl, {
  dialect: "mysql",
  dialectOptions: {
    charset: "utf8mb4",
    ...(env.databaseSsl ? { ssl: { rejectUnauthorized: true } } : {})
  },
  define: {
    charset: "utf8mb4",
    collate: "utf8mb4_unicode_ci"
  },
  logging: false
});
