export interface Env {
  DB: D1Database;
  JWT_SECRET: string;
  CORS_ORIGIN: string;
}

export interface JWTPayload {
  sub: number;
  username: string;
  role: 'doctor' | 'receptionist';
  full_name: string;
}
