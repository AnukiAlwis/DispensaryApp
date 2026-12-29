import apiClient from "../../../services/apiClient";
import { TemporaryPasswordResponse, UserRequest, UserResponseDto } from "../types";

/** Admin user management (USER_MANAGE). Listing needs USER_VIEW, which admins have. */
export const userService = {
  list: async (): Promise<UserResponseDto[]> => {
    const res = await apiClient.get("/users");
    return res.data;
  },

  /** The response carries the temporary password, once. */
  create: async (request: UserRequest): Promise<UserResponseDto> => {
    const res = await apiClient.post("/users", request);
    return res.data;
  },

  update: async (id: string, request: UserRequest): Promise<UserResponseDto> => {
    const res = await apiClient.put(`/users/${id}`, request);
    return res.data;
  },

  resetPassword: async (id: string): Promise<TemporaryPasswordResponse> => {
    const res = await apiClient.post(`/users/${id}/reset-password`);
    return res.data;
  },

  deactivate: async (id: string): Promise<UserResponseDto> => {
    const res = await apiClient.patch(`/users/${id}/deactivate`);
    return res.data;
  },

  activate: async (id: string): Promise<UserResponseDto> => {
    const res = await apiClient.patch(`/users/${id}/activate`);
    return res.data;
  },
};
