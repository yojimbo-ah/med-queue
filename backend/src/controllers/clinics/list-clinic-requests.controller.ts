import type { RequestHandler } from "express";
import { ClinicRequest } from "../../models/clinic-request-model";
import { ClinicRequestStatus } from "@med-queue/common";
import { asyncHandler } from "../auth/auth-utils";

export const listClinicRequests: RequestHandler = asyncHandler(
  async (_request, response) => {
    const clinicRequests = await ClinicRequest.find({
      status: {
        $in: [ClinicRequestStatus.Pending, ClinicRequestStatus.Provisioning]
      }
    })
      .sort({ createdAt: 1 })
      .populate("requestedBy", "firstName lastName email role");

    response.status(200).json({ clinicRequests });
  }
);
