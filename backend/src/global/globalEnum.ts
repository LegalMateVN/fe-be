export enum HttpMessage {
  OK = 'Server Response Success',
  CREATED = 'Resource created successfully',
  BAD_REQUEST = 'Bad request',
  UNAUTHORIZED = 'Unauthorized',
  FORBIDDEN = 'Forbidden',
  NOT_FOUND = 'Resource not found',
  CONFLICT = 'Resource already exists',
  INTERNAL_SERVER_ERROR = 'Internal server error',
}

export enum Role {
  USER = 'user',
  ADMIN = 'admin',
}
