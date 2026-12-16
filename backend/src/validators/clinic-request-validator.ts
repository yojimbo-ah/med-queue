import { body, param, validationResult } from "express-validator";
import type { RequestHandler } from "express";

const sendValidationErrors: RequestHandler = (request, response, next) => {
  const result = validationResult(request);
  if (result.isEmpty()) {
    next();
    return;
  }

  response.status(400).json({
    errors: result.array().map((error) => ({
      field: "path" in error ? error.path : "body",
      message: error.msg
    }))
  });
};

function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

export const createClinicRequestValidation = [
  body("name")
    .isString()
    .withMessage("Clinic name must be text")
    .bail()
    .trim()
    .isLength({ min: 1, max: 150 })
    .withMessage("Clinic name is required and must be at most 150 characters"),
  body("address")
    .isString()
    .withMessage("Clinic address must be text")
    .bail()
    .trim()
    .isLength({ min: 1, max: 500 })
    .withMessage("Clinic address is required and must be at most 500 characters"),
  body("timezone")
    .isString()
    .withMessage("Timezone must be text")
    .bail()
    .trim()
    .custom(isValidTimezone)
    .withMessage("Enter a valid IANA timezone"),
  body("settings").isObject().withMessage("Clinic settings are required"),
  body("settings.defaultAbsenceTimeoutSec")
    .isInt({ min: 0 })
    .withMessage("Absence timeout must be a non-negative integer")
    .toInt(),
  body("settings.notificationLeadTimeMin")
    .isInt({ min: 0 })
    .withMessage("Notification lead time must be a non-negative integer")
    .toInt(),
  body("settings.notificationPositionThreshold")
    .isInt({ min: 1 })
    .withMessage("Notification position threshold must be at least 1")
    .toInt(),
  body("settings.defaultDailyCapacity")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Daily capacity must be at least 1")
    .toInt(),
  sendValidationErrors
];

export const clinicRequestIdValidation = [
  param("requestId").isMongoId().withMessage("Invalid clinic request ID"),
  sendValidationErrors
];

export const rejectClinicRequestValidation = [
  ...clinicRequestIdValidation.slice(0, -1),
  body("reason")
    .isString()
    .withMessage("Rejection reason must be text")
    .bail()
    .trim()
    .isLength({ min: 1, max: 500 })
    .withMessage("A rejection reason is required and must be at most 500 characters"),
  sendValidationErrors
];
