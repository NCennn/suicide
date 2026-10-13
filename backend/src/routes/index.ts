import { Router } from "express";
import { adminRoutes } from "./adminRoutes.js";
import { authRoutes } from "./authRoutes.js";
import { questionnaireRoutes } from "./questionnaireRoutes.js";
import { videoRoutes } from "./videoRoutes.js";
import { collaborationRoutes } from "./collaborationRoutes.js";
import { articleRoutes } from "./articleRoutes.js";
import { careRoutes } from "./careRoutes.js";
import { profileRoutes } from "./profileRoutes.js";
import { whatsappOutboxRoutes } from "./whatsappOutboxRoutes.js";

export const apiRoutes = Router();

apiRoutes.use("/auth", authRoutes);
apiRoutes.use("/admin", adminRoutes);
apiRoutes.use("/questionnaires", questionnaireRoutes);
apiRoutes.use("/videos", videoRoutes);
apiRoutes.use("/collaboration", collaborationRoutes);
apiRoutes.use("/articles", articleRoutes);
apiRoutes.use("/profile", profileRoutes);
apiRoutes.use("/care", careRoutes);
apiRoutes.use("/whatsapp-outbox", whatsappOutboxRoutes);
