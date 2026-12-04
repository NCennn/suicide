import { Op } from "sequelize";
import { expect, it, vi } from "vitest";

const findAll = vi.fn().mockResolvedValue([]);
const User = {};

vi.mock("../src/models/index.js", () => ({
  ConversationMember: { findAll },
  User
}));
vi.mock("../src/services/consultationFlowService.js", () => ({}));
vi.mock("../src/services/videoService.js", () => ({}));

const { enqueueUnreadReminders } = await import("../src/services/whatsappOutboxService.js");

it("restricts unread reminders to active professionals with WhatsApp, excluding parents", async () => {
  await expect(enqueueUnreadReminders(new Date("2026-12-04T12:00:00Z"))).resolves.toBe(0);
  expect(findAll).toHaveBeenCalledWith({
    attributes: ["userId", "conversationId", "joinedAt", "lastReadAt"],
    include: [{
      model: User,
      attributes: ["whatsapp"],
      where: {
        role: { [Op.in]: ["lecturer", "psychologist", "external_psychologist", "psychiatrist", "psychiatric_nurse"] },
        status: "active",
        whatsapp: { [Op.ne]: null }
      }
    }]
  });
});
