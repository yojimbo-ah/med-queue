import type { RequestHandler } from "express";
import { Types } from "mongoose";
import { ClinicRequestStatus } from "@med-queue/common";
import { Clinic } from "../../models/clinic-model";
import { ClinicRequest } from "../../models/clinic-request-model";
import { asyncHandler, isDuplicateKeyError } from "../auth/auth-utils";

export const approveClinicRequest: RequestHandler = asyncHandler(
  async (request, response) => {
    if (!request.currentUser) {
      response.status(401).json({ error: "Authentication required" });
      return;
    }

    const clinicRequest = await ClinicRequest.findById(request.params.requestId);
    if (!clinicRequest) {
      response.status(404).json({ error: "Clinic request not found" });
      return;
    }

    if (clinicRequest.status === ClinicRequestStatus.Rejected) {
      response.status(409).json({ error: "Rejected requests cannot be approved" });
      return;
    }

    if (clinicRequest.status === ClinicRequestStatus.Approved) {
      if (!clinicRequest.clinicId) {
        throw new Error("Approved clinic request is missing its clinic reference");
      }

      const clinic = await Clinic.findById(clinicRequest.clinicId);
      if (!clinic) {
        throw new Error("Approved clinic request references a missing clinic");
      }

      response.status(200).json({ clinic, clinicRequest });
      return;
    }

    if (clinicRequest.status === ClinicRequestStatus.Pending) {
      const claimedRequest = await ClinicRequest.findOneAndUpdate(
        {
          _id: clinicRequest._id,
          status: ClinicRequestStatus.Pending
        },
        {
          $set: {
            status: ClinicRequestStatus.Provisioning,
            reviewedByUserId: new Types.ObjectId(request.currentUser.id),
            reviewedAt: new Date()
          }
        },
        { new: true }
      );

      if (!claimedRequest) {
        response.status(409).json({ error: "Clinic request is being reviewed" });
        return;
      }
    }

    let clinic = await Clinic.findOne({
      provisioningRequestId: clinicRequest.id
    });

    if (!clinic) {
      try {
        const newClinic = Clinic.build({
          name: clinicRequest.name,
          address: clinicRequest.address,
          timezone: clinicRequest.timezone,
          settings: clinicRequest.settings,
          provisioningRequestId: clinicRequest.id
        });
        await newClinic.save();
        clinic = await Clinic.findOne({
          provisioningRequestId: clinicRequest.id
        });
      } catch (error) {
        if (!isDuplicateKeyError(error)) {
          throw error;
        }

        clinic = await Clinic.findOne({
          provisioningRequestId: clinicRequest.id
        });
        if (!clinic) {
          throw error;
        }
      }
    }

    if (!clinic) {
      throw new Error("Clinic provisioning completed without a clinic record");
    }

    const approvedRequest = await ClinicRequest.findOneAndUpdate(
      {
        _id: clinicRequest._id,
        status: ClinicRequestStatus.Provisioning
      },
      {
        $set: {
          status: ClinicRequestStatus.Approved,
          clinicId: clinic._id
        }
      },
      { new: true }
    );

    if (!approvedRequest) {
      const currentRequest = await ClinicRequest.findById(clinicRequest._id);
      if (
        currentRequest?.status !== ClinicRequestStatus.Approved ||
        !currentRequest.clinicId?.equals(clinic._id)
      ) {
        response.status(409).json({ error: "Clinic request changed during approval" });
        return;
      }

      response.status(200).json({ clinic, clinicRequest: currentRequest });
      return;
    }

    response.status(201).json({ clinic, clinicRequest: approvedRequest });
  }
);
