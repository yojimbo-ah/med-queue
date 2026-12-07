import "dotenv/config";

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  mongoUri: required("MONGO_URI", "mongodb://localhost:27017/medqueue"),
  natsUrl: required("NATS_URL", "nats://localhost:4222"),
  frontendOrigin: required("FRONTEND_ORIGIN", "http://localhost:5173")
};
