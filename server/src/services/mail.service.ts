// Settings from the .env file
import { env } from "@/config/env";
// Our own error, with a status code
import { AppError } from "@/utils/AppError";

// Brevo key and sender address
const { apiKey, from } = env.mail;

// Sends one email through Brevo
async function send(to: string, subject: string, text: string) {
  // The email settings are missing
  if (!apiKey || !from) {
    // 503 = service not available
    throw new AppError(503, "Email is not set up on the server yet.");
  }

  // Call the Brevo API
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    // Send data
    method: "POST",
    // Our key, and the type of the data
    headers: { "api-key": apiKey, "Content-Type": "application/json" },
    // The email as JSON
    body: JSON.stringify({
      // Who it comes from
      sender: { name: "CodeCollab", email: from },
      // Who gets it
      to: [{ email: to }],
      // Title of the email
      subject,
      // Text of the email
      textContent: text,
    }),
  });

  // Brevo refused it
  if (!response.ok) {
    // Log the reason
    console.error("Brevo error:", response.status, await response.text());
    // 502 = another service failed
    throw new AppError(502, "We couldn't send the email. Please try again.");
  }
}

// The emails the app can send
export const mailService = {
  // True when both settings are filled in
  isSetUp: Boolean(apiKey && from),

  // Email with a link to choose a new password
  sendPasswordReset(to: string, username: string, link: string) {
    // Send it
    return send(
      to,
      // Title
      "Reset your CodeCollab password",
      // The text of the email
      `Hi ${username},\n\n` +
        `Someone asked to reset the password of your CodeCollab account. ` +
        `Open this link to choose a new one:\n${link}\n\n` +
        `The link works once and expires in 1 hour. If this wasn't you, ` +
        `ignore this email and your password stays the same.`,
    );
  },

  // Email that invites someone to a room
  sendInvitation(input: {
    // Who gets it
    to: string;
    // Name of the room
    roomName: string;
    // Name of the inviter
    invitedBy: string;
    // Role they will get
    role: string;
  }) {
    // Invitations are accepted on the dashboard
    const link = `${env.clientUrl}/dashboard`;
    // Send it
    return send(
      input.to,
      // Title
      `${input.invitedBy} invited you to "${input.roomName}" on CodeCollab`,
      // The text of the email
      `${input.invitedBy} invited you to join the room "${input.roomName}" as ${input.role}.\n\n` +
        `Log in or create an account with this email (${input.to}), then accept ` +
        `the invitation on your dashboard:\n${link}\n\n` +
        `The invitation expires in 7 days.`,
    );
  },
};
