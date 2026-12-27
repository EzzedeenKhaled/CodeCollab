// Library for hashing passwords safely
import argon2 from "argon2";

// Turns a password into a hash that is safe to store
export const hashPassword = (password: string): Promise<string> => {
  // argon2 adds a random salt by itself
  return argon2.hash(password);
};

// Checks a typed password against the stored hash
export const verifyPassword = (
  // What the user typed
  password: string,
  // The hash from the database
  storedHash: string,
): Promise<boolean> => {
  // True when they match
  return argon2.verify(storedHash, password);
};
