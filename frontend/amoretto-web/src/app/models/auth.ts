export interface StaffUser {
  id: string;
  username: string;
  fullName: string;
  email: string | null;
  roles: string[];
  permissions: string[];
}

export interface StaffSession {
  token: string;
  expiresAt: string;
  user: StaffUser;
}
