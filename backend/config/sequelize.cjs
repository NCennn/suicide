require("dotenv").config();

const url = process.env.DATABASE_URL;

if (!url) {
  throw new Error("DATABASE_URL is required");
}

module.exports = {
  development: {
    url,
    dialect: "mysql",
    dialectOptions: {
      charset: "utf8mb4"
    },
    define: {
      charset: "utf8mb4",
      collate: "utf8mb4_unicode_ci"
    }
  },
  test: {
    url: process.env.TEST_DATABASE_URL || url,
    dialect: "mysql",
    logging: false,
    dialectOptions: {
      charset: "utf8mb4"
    },
    define: {
      charset: "utf8mb4",
      collate: "utf8mb4_unicode_ci"
    }
  },
  production: {
    url,
    dialect: "mysql",
    dialectOptions: {
      charset: "utf8mb4",
      ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined
    },
    define: {
      charset: "utf8mb4",
      collate: "utf8mb4_unicode_ci"
    }
  }
};
