// Load the variables from the .env file
import "dotenv/config";
// Zod checks that data has the right shape
import { z } from "zod";

// Rules for every environment variable
const envSchema = z.object({
  // Port number, 4000 if it is missing
  PORT: z.coerce.number().int().positive().default(4000),
  // Allowed website addresses
  CLIENT_URL: z
    // It is read as text
    .string()
    // Used when the variable is missing
    .default("http://localhost:5173")
    // Split "a,b" into a list and remove the spaces
    .transform((value) => value.split(",").map((url) => url.trim()))
    // Every item must be a valid URL, with at least one
    .pipe(z.array(z.url()).min(1)),
  // Database address, required
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  // Secret for access tokens, required
  JWT_ACCESS_SECRET: z.string().min(1, "JWT_ACCESS_SECRET is required"),
  // Secret for refresh tokens, required
  JWT_REFRESH_SECRET: z.string().min(1, "JWT_REFRESH_SECRET is required"),
  // Running mode, "development" by default
  NODE_ENV: z.enum(["development", "production"]).default("development"),
  // Email key, optional
  BREVO_API_KEY: z.string().optional(),
  // Sender address, optional
  MAIL_FROM: z.string().optional(),
  // AI review key, optional
  OPENROUTER_API_KEY: z.string().optional(),
  // AI model, a free one by default
  OPENROUTER_MODEL: z.string().default("openrouter/free"),
});

// Check the real variables against the rules
const parsed = envSchema.safeParse(process.env);

// Something is missing or wrong
if (!parsed.success) {
  // Stop the server from starting
  throw new Error("Invalid environment variables");
}

// The checked values
const data = parsed.data;

// Settings with simple names, used by the rest of the server
export const env = {
  // Port the server listens on
  port: data.PORT,
  // All the allowed website addresses
  clientUrls: data.CLIENT_URL,
  // The first address, used for links in emails
  clientUrl: data.CLIENT_URL[0],
  // Database address
  databaseUrl: data.DATABASE_URL,
  // Signs access tokens
  jwtAccessSecret: data.JWT_ACCESS_SECRET,
  // Signs refresh tokens
  jwtRefreshSecret: data.JWT_REFRESH_SECRET,
  // Running mode
  nodeEnv: data.NODE_ENV,
  // True on the live server
  isProduction: data.NODE_ENV === "production",
  // Email settings
  mail: {
    // Brevo key
    apiKey: data.BREVO_API_KEY,
    // Sender address
    from: data.MAIL_FROM,
  },
  // AI review settings
  openRouter: {
    // OpenRouter key
    apiKey: data.OPENROUTER_API_KEY,
    // Model name
    model: data.OPENROUTER_MODEL,
  },
};
