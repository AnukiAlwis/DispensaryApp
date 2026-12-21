import { useContext, useSyncExternalStore } from "react";
import { ReactReduxContext } from "react-redux";
import { CLINICAL_TERMS_MANAGE } from "../types";

const noSubscribe = () => () => undefined;

/**
 * Whether the signed-in user may add words (quick add, Settings). Reads the Redux store when one is
 * present and is simply false without one, so the clinical fields also render in isolation (tests).
 */
export function useCanManageTerms(): boolean {
  const store = useContext(ReactReduxContext)?.store;
  return useSyncExternalStore(store ? store.subscribe : noSubscribe, () => {
    const permissions: string[] | undefined = store?.getState()?.user?.userDetails?.permissions;
    return !!permissions?.includes(CLINICAL_TERMS_MANAGE);
  });
}
