// Rules for the register form
import { registerSchema, type RegisterInput } from "@/schemas/register.schema";
// Checks data against a schema
import { validate } from "@/utils/validate";

// Checks the body of a register request
export const validateRegister = (body: unknown): RegisterInput =>
  // Returns clean data or throws a 400 error
  validate(registerSchema, body);
