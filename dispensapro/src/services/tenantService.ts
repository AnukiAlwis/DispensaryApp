import apiClient from "./apiClient";

export interface CurrentTenant {
  id: string;
  name: string;
  code: string;
}

export const tenantService = {
  /** The logged-in user's own clinic. Quiet: callers fall back gracefully if it fails. */
  getCurrent: async (): Promise<CurrentTenant> => {
    const res = await apiClient.get<CurrentTenant>("/tenants/current", { suppressSnackbar: true });
    return res.data;
  },
};
