import { createApp } from "./app.js";
import { sequelize } from "./models/index.js";
import { env } from "./config/env.js";

await sequelize.authenticate();

createApp().listen(env.port, () => {
  console.log(`Kalbu API listening on port ${env.port}`);
});
