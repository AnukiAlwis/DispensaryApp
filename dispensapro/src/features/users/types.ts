export type DisplayPosition = "ADMIN" | "DOCTOR" | "NURSE" | "PHARMACIST" | "RECEPTIONIST";

export const DISPLAY_POSITIONS: DisplayPosition[] = ["ADMIN", "DOCTOR", "NURSE", "PHARMACIST", "RECEPTIONIST"];

export interface UserResponseDto {
  id: string;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  roles: string[];
  permissions: string[];
  displayPosition?: DisplayPosition | null;
  doctorCharge: number | null;
  tenantId: string;
  createdAt: string;
  updatedAt: string;
  isActive?: boolean;
  mustChangePassword?: boolean;
  /** Only in the create response: shown once to the admin. */
  temporaryPassword?: string;
}

/** A role as the backend expects it in a user request: the id links it, the name drives the doctor-charge rule. */
export interface RoleRef {
  id: string;
  name: string;
}

export interface UserRequest {
  username: string;
  fullName: string;
  email: string;
  phone: string;
  roles: RoleRef[];
  displayPosition?: DisplayPosition | null;
  doctorCharge?: number | null;
}

export interface TemporaryPasswordResponse {
  temporaryPassword: string;
}

export type UserStatus = "Active" | "Deactivated" | "Must change password";

export const userStatus = (user: Pick<UserResponseDto, "isActive" | "mustChangePassword">): UserStatus => {
  if (user.isActive === false) return "Deactivated";
  if (user.mustChangePassword) return "Must change password";
  return "Active";
};
