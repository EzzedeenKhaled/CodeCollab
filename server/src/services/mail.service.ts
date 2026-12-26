import { env } from "@/config/env";
import { AppError } from "@/utils/AppError";

const { apiKey, from } = env.mail;

async function send(to: string, subject: string, text: string) {
  if (!apiKey || !from) {
    throw new AppError(503, "Email is not set up on the server yet.");
  }

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      sender: { name: "CodeCollab", email: from },
      to: [{ email: to }],
      subject,
      textContent: text,
    }),
  });

  if (!response.ok) {
    console.error("Brevo error:", response.status, await response.text());
    throw new AppError(502, "We couldn't send the email. Please try again.");
  }
}

export const mailService = {
  isSetUp: Boolean(apiKey && from),

  sendPasswordReset(to: string, username: string, link: string) {
    return send(
      to,
      "Reset your CodeCollab password",
      `Hi ${username},\n\n` +
        `Someone asked to reset the password of your CodeCollab account. ` +
        `Open this link to choose a new one:\n${link}\n\n` +
        `The link works once and expires in 1 hour. If this wasn't you, ` +
        `ignore this email and your password stays the same.`,
    );
  },

  sendInvitation(input: {
    to: string;
    roomName: string;
    invitedBy: string;
    role: string;
  }) {
    const link = `${env.clientUrl}/dashboard`;
    return send(
      input.to,
      `${input.invitedBy} invited you to "${input.roomName}" on CodeCollab`,
      `${input.invitedBy} invited you to join the room "${input.roomName}" as ${input.role}.\n\n` +
        `Log in or create an account with this email (${input.to}), then accept ` +
        `the invitation on your dashboard:\n${link}\n\n` +
        `The invitation expires in 7 days.`,
    );
  },
};
