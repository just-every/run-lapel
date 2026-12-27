/** A refusal whose status and message are safe to return to the caller as they are. */
export class QueueError extends Error {
  constructor(readonly status: 400 | 403 | 404 | 409 | 422 | 503, message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'QueueError'
  }
}

export const forbidden = () => new QueueError(403, 'You do not have access to this.')
export const notFound = () => new QueueError(404, 'Review not found.')
export const conflict = (message: string) => new QueueError(409, message)
export const invalid = (message: string) => new QueueError(422, message)
