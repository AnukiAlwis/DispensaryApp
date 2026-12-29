import { useCallback, useEffect, useState } from "react";
import { userService } from "../services/userService";
import { listRoles, RoleDto } from "../../../services/roleApiService";
import { UserRequest, UserResponseDto } from "../types";

/** Users and roles for the admin Users screen. Actions re-throw so the screen can show the error. */
export const useUsers = () => {
  const [users, setUsers] = useState<UserResponseDto[]>([]);
  const [roles, setRoles] = useState<RoleDto[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      setUsers(await userService.list());
    } catch (err) {
      console.error("Failed to load users:", err);
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
    listRoles()
      .then(setRoles)
      .catch((err) => console.error("Failed to load roles:", err));
  }, [fetchUsers]);

  const replace = (updated: UserResponseDto) =>
    setUsers((current) => current.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)));

  const createUser = async (request: UserRequest) => {
    const created = await userService.create(request);
    await fetchUsers();
    return created;
  };

  const updateUser = async (id: string, request: UserRequest) => {
    const updated = await userService.update(id, request);
    replace(updated);
    return updated;
  };

  const resetPassword = async (id: string) => {
    const response = await userService.resetPassword(id);
    setUsers((current) => current.map((u) => (u.id === id ? { ...u, mustChangePassword: true } : u)));
    return response.temporaryPassword;
  };

  const setActive = async (id: string, active: boolean) => {
    const updated = active ? await userService.activate(id) : await userService.deactivate(id);
    replace(updated);
    return updated;
  };

  return { users, roles, loading, fetchUsers, createUser, updateUser, resetPassword, setActive };
};
