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

export interface Customer {
  id: string;
  username: string;
  fullName: string;
  email: string | null;
  phoneNumber: string;
}

export interface CustomerSession {
  token: string;
  expiresAt: string;
  consumer: Customer;
}

export interface NewCustomer {
  username: string;
  fullName: string;
  email: string | null;
  phoneNumber: string;
  password: string;
}
