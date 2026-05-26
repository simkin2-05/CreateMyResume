export class AppError extends Error {
  constructor(
    public readonly code: string,
    public readonly userMessage: string,
    public readonly statusCode = 400,
    public readonly auditDetails: Record<string, unknown> = {}
  ) {
    super(userMessage);
    this.name = "AppError";
  }
}

export function toErrorResponse(error: unknown) {
  if (error instanceof AppError) {
    return {
      statusCode: error.statusCode,
      body: {
        error: {
          code: error.code,
          message: error.userMessage
        }
      }
    };
  }

  return {
    statusCode: 500,
    body: {
      error: {
        code: "unexpected-error",
        message:
          "Something went wrong while processing your request. Please try again."
      }
    }
  };
}
