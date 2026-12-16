import type { RequestHandler } from "express";
import { Types } from "mongoose";
import { ClinicRequest } from "../../models/clinic-request-model";
import { asyncHandler } from "../auth/auth-utils";

export const createClinicRequest: RequestHandler = asyncHandler(
  async (request, response) => {
    if (!request.currentUser) {
      response.status(401).json({ error: "Authentication required" });
      return;
    }

    const clinicRequest = ClinicRequest.build({
      name: request.body.name,
      address: request.body.address,
      timezone: request.body.timezone,
      settings: request.body.settings,
      requestedBy: new Types.ObjectId(request.currentUser.id)
    });

    await clinicRequest.save();
    response.status(201).json({ clinicRequest });
  }
);
