import { connect, type NatsConnection } from "@nats-io/transport-node";
import { config } from "../config";

export function connectToNats(): Promise<NatsConnection> {
  return connect({ servers: config.natsUrl });
}
