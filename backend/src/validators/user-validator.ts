import { body, validationResult } from "express-validator";
import type { RequestHandler } from "express";
import { UserRole } from "@med-queue/common";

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
// these are the register validators  , they get written in array format 
// and added as middleware in the router and the library does the rest 
export const registerValidation = [
  body("firstName")
    .isString()
    .withMessage("First name must be text")
    .bail()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage("First name is required and must be at most 100 characters"),
  body("lastName")
    .isString()
    .withMessage("Last name must be text")
    .bail()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage("Last name is required and must be at most 100 characters"),
  body("email")
    .isEmail()
    .withMessage("Enter a valid email address"),
  body("password")
    .isString()
    .withMessage("Password must be text")
    .bail()
    .isLength({ min: 8 })
    .withMessage("Password must contain at least 8 characters"),
  body("phoneNumber")
    .isString()
    .withMessage("Phone number must be text")
    .bail()
    .trim()
    .isLength({ min: 5, max: 32 })
    .withMessage("Enter a valid phone number"),
  body("role")
    .optional()
    .isIn([UserRole.Patient])
    .withMessage("New accounts must use the patient role"),
  sendValidationErrors
];

export const loginValidation = [
  body("email")
    .isEmail()
    .withMessage("Enter a valid email address"),
  body("password")
    .isString()
    .withMessage("Password must be text")
    .bail()
    .notEmpty()
    .withMessage("Password is required"),
  sendValidationErrors
];
