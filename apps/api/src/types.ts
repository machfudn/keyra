export interface Env {
  DB: D1Database;
  ALLOWED_ORIGINS: string;
  CHROME_EXTENSION_ID: string;
  JWT_SECRET: string;
}

export interface AuthVariables {
  userId: string;
  email: string;
}
