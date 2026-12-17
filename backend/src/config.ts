import "dotenv/config";

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}
const accessJwtKey = required("ACCESS_JWT_KEY");
const refreshJwtKey = required("JWT_KEY");
const redisPort = Number(required("REDIS_PORT", "6379"));

if (accessJwtKey.length < 32 || refreshJwtKey.length < 32) {
  throw new Error("JWT secrets must each be at least 32 characters long");
}

if (accessJwtKey === refreshJwtKey) {
  throw new Error("Access and refresh JWT secrets must be different");
}

if (!Number.isInteger(redisPort) || redisPort < 1 || redisPort > 65535) {
  throw new Error("REDIS_PORT must be an integer between 1 and 65535");
}

// thse must change before switching to deployment 
// in case of any error always return here for seeing why 
// it possibly happened

export const config = {
  port: Number(process.env.PORT ?? 3000),
  mongoUri: required("MONGO_URI", "mongodb://localhost:27017/medqueue"),
  redisHost: required("REDIS_HOST", "localhost"),
  redisPort,
  natsUrl: required("NATS_URL", "nats://localhost:4222"),
  natsClusterId: required("NATS_CLUSTER_ID", "med-queue"),
  natsClientId: required(
    "NATS_CLIENT_ID",
    `med-queue-backend-${process.env.HOSTNAME ?? "local"}-${process.pid}`
  ),
  frontendOrigin: required("FRONTEND_ORIGIN", "http://localhost:5173"),
  accessJwtKey,
  refreshJwtKey,
  nodeEnv: process.env.NODE_ENV ?? "development"
};
