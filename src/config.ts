import { z } from "zod";

const configSchema = z.object({
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  SERVER_NAME: z.string().default("swole-mcp-server"),
  SERVER_VERSION: z.string().default("1.0.0"),
  LOG_LEVEL: z.enum(["error", "warn", "info", "debug"]).default("info"),

  // Swole MCP Server specific configuration
  WGER_API_BASE_URL: z.string().url().default("https://wger.de/api/v2/"),
  DEFAULT_LANGUAGE: z.string().default("en"),
  CACHE_TTL_SECONDS: z.coerce.number().default(3600), // 1 hour
  MAX_API_REQUESTS_PER_MINUTE: z.coerce.number().default(60),
  DEFAULT_EXERCISE_LIMIT: z.coerce.number().min(1).max(100).default(10),
});

export type Config = z.infer<typeof configSchema>;

let config: Config;

export function getConfig(): Config {
  if (!config) {
    try {
      config = configSchema.parse(process.env);
    } catch (error) {
      console.error("❌ Invalid environment configuration:", error);
      process.exit(1);
    }
  }
  return config;
}

export function isProduction(): boolean {
  return getConfig().NODE_ENV === "production";
}

export function isDevelopment(): boolean {
  return getConfig().NODE_ENV === "development";
}
