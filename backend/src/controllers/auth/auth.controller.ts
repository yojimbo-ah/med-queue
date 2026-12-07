import type { RequestHandler } from "express";

export const notImplemented: RequestHandler = (_request, response) => {
  response.status(501).json({ error: "Authentication endpoint not implemented" });
};
