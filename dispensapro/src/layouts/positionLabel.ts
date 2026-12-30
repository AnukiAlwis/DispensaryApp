interface PositionSource {
  roles?: string[] | null;
  displayPosition?: string | null;
}

/**
 * Text shown under the user's name in the top bar: the saved position if there is one,
 * otherwise "Owner" for the owner role (it has no position of its own), otherwise "No position".
 */
export function positionLabel(user: PositionSource | null | undefined): string {
  if (user?.displayPosition) return user.displayPosition;
  if (user?.roles?.includes("OWNER")) return "Owner";
  return "No position";
}
