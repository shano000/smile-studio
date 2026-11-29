/** An error whose code is safe to show the customer (translated on the client). */
export class PublicError extends Error {
  constructor(public code: string) {
    super(code);
  }
}
