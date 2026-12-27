// A user as the app sees it. It never holds the password.
export class User {
  // "public readonly" creates the fields and makes them read-only
  constructor(
    // Unique id
    public readonly id: number,
    // Display name
    public readonly username: string,
    // Email address
    public readonly email: string,
  ) {}
}
