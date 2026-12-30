import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_URL: z
    .string()
    .default("http://localhost:5173")
    .transform((value) => value.split(",").map((url) => url.trim()))
    .pipe(z.array(z.url()).min(1)),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  JWT_ACCESS_SECRET: z.string().min(1, "JWT_ACCESS_SECRET is required"),
  JWT_REFRESH_SECRET: z.string().min(1, "JWT_REFRESH_SECRET is required"),
  NODE_ENV: z.enum(["development", "production"]).default("development"),
  RUN_CODE_ENABLED: z.enum(["true", "false"]).default("false"),
  BREVO_API_KEY: z.string().optional(),
  MAIL_FROM: z.string().optional(),
  OPENROUTER_API_KEY: z.string().optional(),
  OPENROUTER_MODEL: z.string().default("openrouter/free"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  throw new Error("Invalid environment variables");
}

const data = parsed.data;

export const env = {
  port: data.PORT,
  clientUrls: data.CLIENT_URL,
  clientUrl: data.CLIENT_URL[0],
  databaseUrl: data.DATABASE_URL,
  jwtAccessSecret: data.JWT_ACCESS_SECRET,
  jwtRefreshSecret: data.JWT_REFRESH_SECRET,
  nodeEnv: data.NODE_ENV,
  isProduction: data.NODE_ENV === "production",
  runCodeEnabled: data.RUN_CODE_ENABLED === "true",
  mail: {
    apiKey: data.BREVO_API_KEY,
    from: data.MAIL_FROM,
  },
  openRouter: {
    apiKey: data.OPENROUTER_API_KEY,
    model: data.OPENROUTER_MODEL,
  },
};
