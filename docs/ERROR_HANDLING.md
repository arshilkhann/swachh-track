# ERROR_HANDLING.md

## Standard Error Response Format
All error responses (4xx/5xx) are formatted by the centralized error-handling middleware:

```json
{
  "success": false,
  "message": "Validation failed",
  "code": "VALIDATION_ERROR",
  "requestId": "req-uuid",
  "errors": [
    {
      "field": "description",
      "message": "Description must be at least 10 characters"
    }
  ]
}
```
(`errors` is included for validation failures; `requestId` enables log correlation.)

## Error Codes & HTTP Statuses
- `400 BAD_REQUEST` / `VALIDATION_ERROR`: Zod schema failure, malformed JSON, single coordinate, invalid date range.
- `401 UNAUTHORIZED` / `INVALID_REFRESH_TOKEN`: Missing/expired/malformed JWT, invalid credentials, revoked refresh token.
- `403 FORBIDDEN` / `ACCOUNT_INACTIVE`: Role lacks permission, inactive account, self-lockout attempt.
- `404 NOT_FOUND`: Resource missing or unauthorized cross-citizen/cross-tenant record (prevents existence disclosure).
- `409 CONFLICT`: Duplicate email, duplicate feedback, concurrent/invalid state conflict, inactive resource conflict.
- `413 PAYLOAD_TOO_LARGE`: File exceeds `5 MB` upload limit.
- `422 UNPROCESSABLE_ENTITY`: Invalid complaint state transition (e.g. `SUBMITTED -> RESOLVED`).
- `429 TOO_MANY_REQUESTS`: Rate limit exceeded.
- `500 INTERNAL_ERROR`: Unexpected server error (never returns stack traces or DB details in production).

## Centralized Error Handling Rules
1. Throw typed `AppError` subclasses (`BadRequestError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`, `UnprocessableError`) from services/middleware.
2. Express 5 / async wrapper forwards rejected promises to `errorHandler`.
3. Map Prisma errors cleanly (`P2002` -> `409 CONFLICT`, `P2025` -> `404 NOT_FOUND`, `P2003` -> `400 BAD_REQUEST`).
4. Map Multer errors (`LIMIT_FILE_SIZE` -> `413`, invalid type -> `400`).
5. Log `5xx` errors with `requestId`, route, and sanitized context; never leak stack traces to clients in `NODE_ENV=production`.
