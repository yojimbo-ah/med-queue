import { Router } from "express";
import { UserRole } from "@med-queue/common";
import { approveClinicRequest } from "../controllers/clinics/approve-clinic-request.controller";
import { createClinicRequest } from "../controllers/clinics/create-clinic-request.controller";
import { listClinicRequests } from "../controllers/clinics/list-clinic-requests.controller";
import { rejectClinicRequest } from "../controllers/clinics/reject-clinic-request.controller";
import { authenticate } from "../middlewares/authenticate";
import { requireRole } from "../middlewares/require-role";
import {
  clinicRequestIdValidation,
  createClinicRequestValidation,
  rejectClinicRequestValidation
} from "../validators/clinic-request-validator";

const router = Router();

router.post(
  "/requests",
  authenticate,
  requireRole(UserRole.Doctor),
  createClinicRequestValidation,
  createClinicRequest
);
router.get(
  "/requests",
  authenticate,
  requireRole(UserRole.Admin),
  listClinicRequests
);
router.post(
  "/requests/:requestId/approve",
  authenticate,
  requireRole(UserRole.Admin),
  clinicRequestIdValidation,
  approveClinicRequest
);
router.post(
  "/requests/:requestId/reject",
  authenticate,
  requireRole(UserRole.Admin),
  rejectClinicRequestValidation,
  rejectClinicRequest
);

export { router as clinicRouter };
