import type { RequestHandler } from "express";
import { Types } from "mongoose";
import { ClinicRequestStatus } from "@med-queue/common";
import { ClinicRequest } from "../../models/clinic-request-model";
import { asyncHandler } from "../auth/auth-utils";

export const rejectClinicRequest: RequestHandler = asyncHandler(
  async (request, response) => {
    if (!request.currentUser) {
      response.status(401).json({ error: "Authentication required" });
      return;
    }

    const clinicRequest = await ClinicRequest.findOneAndUpdate(
      {
        _id: request.params.requestId,
        status: ClinicRequestStatus.Pending
      },
      {
        $set: {
          status: ClinicRequestStatus.Rejected,
          reviewedByUserId: new Types.ObjectId(request.currentUser.id),
          reviewedAt: new Date(),
          reviewReason: request.body.reason
        }
      },
      { new: true }
    );

    if (clinicRequest) {
      response.status(200).json({ clinicRequest });
      return;
    }

    const existingRequest = await ClinicRequest.findById(request.params.requestId);
    if (!existingRequest) {
      response.status(404).json({ error: "Clinic request not found" });
      return;
    }

    if (existingRequest.status === ClinicRequestStatus.Rejected) {
      response.status(200).json({ clinicRequest: existingRequest });
      return;
    }

    response.status(409).json({
      error: `Cannot reject a clinic request in ${existingRequest.status} status`
    });
  }
);
