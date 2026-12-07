import Queue from "bull";
import type { TicketNoShowCheckPayload } from "@med-queue/common";
import { config } from "../config";

export const ticketQueue = new Queue<TicketNoShowCheckPayload>("ticket:no-show", {
  redis: {
    host: config.redisHost,
    port: config.redisPort
  }
});
