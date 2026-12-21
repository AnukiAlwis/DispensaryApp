import { QueryClient } from "@tanstack/react-query";

// One shared client, so logout can clear cached data before the next user signs in.
export const queryClient = new QueryClient();
