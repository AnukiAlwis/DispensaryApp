import { ReactNode } from "react";
import { Box, Button, Paper, Skeleton, Stack, Typography } from "@mui/material";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { UseQueryResult } from "@tanstack/react-query";
import InfoTip from "./InfoTip";

interface DashboardCardProps<T> {
  title: string;
  icon?: ReactNode;
  info?: string;
  /** Shown at the top right of the card, for example "Live · 11:00". */
  action?: ReactNode;
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
  /** When true for the loaded data, the empty state is shown instead. */
  isEmpty?: (data: T) => boolean;
  emptyTitle?: string;
  emptyText?: string;
  emptyIcon?: ReactNode;
}

/** A card that loads on its own: placeholder while loading, its own error with Retry, and an empty state. */
export default function DashboardCard<T>({
  title, icon, info, action, query, children, isEmpty, emptyTitle, emptyText, emptyIcon,
}: DashboardCardProps<T>) {
  const failed = query.isError && !query.data;
  return (
    <Paper
      component="section"
      aria-label={title}
      elevation={0}
      sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, border: "1px solid",
        borderColor: failed ? "#FCA5A5" : "#E2E8F0", height: "100%", display: "flex", flexDirection: "column" }}
    >
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }} gap={1}>
        <Stack direction="row" alignItems="center" gap={1}>
          {icon && <Box sx={{ color: "primary.main", display: "flex" }}>{icon}</Box>}
          <Typography variant="h6" component="h2" sx={{ fontSize: 18, fontWeight: 600 }}>{title}</Typography>
          {info && <InfoTip label={title} text={info} />}
        </Stack>
        {action}
      </Stack>

      {query.isLoading && (
        <Box aria-busy="true" aria-label={`Loading ${title}`}>
          <Skeleton width="40%" height={24} />
          <Skeleton width="60%" height={48} />
          <Skeleton width="50%" height={24} />
          <Skeleton width="80%" height={20} sx={{ mt: 2 }} />
        </Box>
      )}

      {failed && (
        <Stack alignItems="center" justifyContent="center" gap={1.5} sx={{ flexGrow: 1, py: 3 }} role="alert">
          <Stack direction="row" alignItems="center" gap={1} sx={{ color: "error.main" }}>
            <ErrorOutlineIcon fontSize="small" />
            <Typography sx={{ fontWeight: 600 }}>Couldn't load this card</Typography>
          </Stack>
          <Button variant="outlined" onClick={() => query.refetch()}>Retry</Button>
        </Stack>
      )}

      {query.data !== undefined && (
        isEmpty?.(query.data) ? (
          <Stack alignItems="center" justifyContent="center" gap={0.5} sx={{ flexGrow: 1, py: 3, textAlign: "center" }}>
            {emptyIcon && <Box sx={{ color: "text.secondary", mb: 1 }}>{emptyIcon}</Box>}
            {emptyTitle && <Typography sx={{ fontWeight: 600 }}>{emptyTitle}</Typography>}
            {emptyText && <Typography color="text.secondary">{emptyText}</Typography>}
          </Stack>
        ) : (
          <Box sx={{ flexGrow: 1 }}>{children(query.data)}</Box>
        )
      )}
    </Paper>
  );
}
