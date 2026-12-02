const path = require("node:path");

module.exports = {
  config: path.resolve("config", "sequelize.cjs"),
  "migrations-path": path.resolve("migrations"),
  "seeders-path": path.resolve("seeders")
};
