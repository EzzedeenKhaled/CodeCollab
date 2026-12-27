// An error with an HTTP status, meant to be shown to the user
export class AppError extends Error {
  // HTTP status code, e.g. 404
  status: number;

  // Takes the status and the message
  constructor(status: number, message: string) {
    // Give the message to the normal Error class
    super(message);
    // Save the status
    this.status = status;
  }
}
