import { createContext, useContext, useEffect, useState } from "react";
import {
  Box, Button, Drawer, IconButton, Stack, Table, TableBody, TableCell, TableHead, TableRow,
  Typography, useMediaQuery, useTheme, Skeleton,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import ArrowBackIosNewIcon from "@mui/icons-material/ArrowBackIosNew";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { dashboardService } from "../services/dashboardService";
import { BillItem, PeriodKey, RecordsPage, VisitItem } from "../types";
import { DEFINITIONS } from "../definitions";
import { titleDates } from "../utils/periodLabels";
import { formatCount, formatMinutes, formatMoney } from "../utils/format";

export type RecordsKind = "doctorVisits" | "doctorBills" | "paidBills" | "unpaidBills" | "visits" | "noShows";

export interface RecordsRequest {
  kind: RecordsKind;
  /** The figure the user opened, for the heading: "Revenue". */
  figure: string;
  doctorId?: string;
  doctorName?: string;
}

const RecordsContext = createContext<(request: RecordsRequest) => void>(() => {});

/** Opens the drawer listing the records behind a number. */
export const useOpenRecords = () => useContext(RecordsContext);

const TITLES: Record<RecordsKind, string> = {
  doctorVisits: "Your patients seen",
  doctorBills: "Your paid bills",
  paidBills: "Paid bills",
  unpaidBills: "Unpaid bills",
  visits: "Patients seen",
  noShows: "No-shows",
};

const NOTES: Record<RecordsKind, string> = {
  doctorVisits: DEFINITIONS.patientsSeenMine,
  doctorBills: "Your paid bills, by bill date. Unpaid and void bills are not counted.",
  paidBills: DEFINITIONS.revenue,
  unpaidBills: DEFINITIONS.unpaid,
  visits: DEFINITIONS.patientsSeen,
  noShows: DEFINITIONS.noShows,
};

const isBills = (kind: RecordsKind) => kind === "doctorBills" || kind === "paidBills" || kind === "unpaidBills";

const loadPage = (kind: RecordsKind, period: PeriodKey, page: number, size: number, doctorId?: string)
  : Promise<RecordsPage<BillItem | VisitItem>> => {
  const paging = { page, size };
  switch (kind) {
    case "doctorVisits": return dashboardService.doctorVisits(period, paging);
    case "doctorBills": return dashboardService.doctorBills(period, paging);
    case "paidBills": return dashboardService.ownerBills(period, "paid", paging);
    case "unpaidBills": return dashboardService.ownerBills(period, "unpaid", paging);
    case "visits": return dashboardService.ownerVisits(period, doctorId, paging);
    case "noShows": return dashboardService.ownerNoShows(period, paging);
  }
};

const when = (iso: string, kind: RecordsKind) => kind === "noShows" ? dayjs(iso).format("D MMM") : dayjs(iso).format("D MMM, HH:mm");

interface ProviderProps {
  period: PeriodKey;
  children: React.ReactNode;
}

/** Holds the records drawer for the whole Dashboard page. Desktop: 600 px from the right. Phone: full screen. */
export function RecordsProvider({ period, children }: ProviderProps) {
  const [request, setRequest] = useState<RecordsRequest | null>(null);
  return (
    <RecordsContext.Provider value={setRequest}>
      {children}
      {request && <RecordsDrawer request={request} period={period} onClose={() => setRequest(null)} />}
    </RecordsContext.Provider>
  );
}

function RecordsDrawer({ request, period, onClose }: { request: RecordsRequest; period: PeriodKey; onClose: () => void }) {
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down("sm"));
  const size = phone ? 8 : 10;
  const [page, setPage] = useState(0);
  const [phoneItems, setPhoneItems] = useState<(BillItem | VisitItem)[]>([]);
  const { kind } = request;

  const query = useQuery<RecordsPage<BillItem | VisitItem>>({
    queryKey: ["dashboard", "records", kind, request.doctorId ?? null, period, page, size],
    queryFn: () => loadPage(kind, period, page, size, request.doctorId),
    placeholderData: keepPreviousData,
    retry: 1,
  });
  const data = query.data;

  // On a phone, "Load more" adds the next page under the ones already shown
  useEffect(() => {
    if (phone && data && data.page === page) {
      setPhoneItems((prev) => (page === 0 ? data.items : [...prev.slice(0, page * size), ...data.items]));
    }
  }, [phone, data, page, size]);

  const title = TITLES[kind] + (request.doctorName ? ` · ${request.doctorName}` : "");
  const shown: (BillItem | VisitItem)[] = phone ? phoneItems : data?.items ?? [];
  const from = data ? data.page * data.size + 1 : 0;
  const to = data ? data.page * data.size + data.items.length : 0;
  const hasNext = data ? to < data.total : false;
  const bills = isBills(kind);

  return (
    <Drawer anchor="right" open onClose={onClose}
      PaperProps={{ sx: { width: { xs: "100%", sm: 600 }, maxWidth: "100%" } }}>
      <Stack sx={{ height: "100%" }}>
        <Box sx={{ px: { xs: 2, sm: 3 }, pt: 2.5, pb: 2 }}>
          <Stack direction="row" alignItems="flex-start" justifyContent="space-between" gap={1}>
            <Stack direction="row" alignItems="center" gap={1}>
              {phone && (
                <IconButton aria-label="Back" onClick={onClose} edge="start"><ArrowBackIosNewIcon fontSize="small" /></IconButton>
              )}
              <Box>
                {!phone && (
                  <Typography variant="overline" sx={{ color: "primary.main", fontWeight: 700, letterSpacing: "0.08em" }}>
                    Behind the number · {request.figure}
                  </Typography>
                )}
                <Typography variant="h6" component="h2" sx={{ fontWeight: 700 }}>
                  {title}{data ? ` · ${titleDates(data.period)}` : ""}
                </Typography>
              </Box>
            </Stack>
            {!phone && <IconButton aria-label="Close" onClick={onClose}><CloseIcon /></IconButton>}
          </Stack>

          {data && (
            <Stack direction="row" gap={4} sx={{ mt: 1.5 }}>
              <Box>
                <Typography variant="body2" color="text.secondary">{bills ? "Bills" : "Patients"}</Typography>
                <Typography sx={{ fontWeight: 700, fontSize: 20 }}>{formatCount(data.total)}</Typography>
              </Box>
              {bills && (
                <Box>
                  <Typography variant="body2" color="text.secondary">Total</Typography>
                  <Typography sx={{ fontWeight: 700, fontSize: 20 }}>LKR {formatMoney(data.sum)}</Typography>
                </Box>
              )}
            </Stack>
          )}
          <Box sx={{ mt: 1.5, p: 1.5, borderRadius: 2, bgcolor: "#E8F0FE" }}>
            <Typography variant="body2">{NOTES[kind]}</Typography>
          </Box>
        </Box>

        <Box sx={{ flexGrow: 1, overflowY: "auto", borderTop: "1px solid #E2E8F0" }}>
          {query.isLoading && <Box sx={{ p: 3 }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} height={40} />)}</Box>}
          {query.isError && !data && (
            <Stack alignItems="center" gap={1.5} sx={{ p: 4 }} role="alert">
              <Typography color="error" sx={{ fontWeight: 600 }}>Couldn't load these records</Typography>
              <Button variant="outlined" onClick={() => query.refetch()}>Retry</Button>
            </Stack>
          )}
          {data && data.total === 0 && (
            <Typography color="text.secondary" sx={{ p: 4, textAlign: "center" }}>No records in this period.</Typography>
          )}

          {data && data.total > 0 && !phone && (
            <Table size="small" aria-label={title}>
              <TableHead>
                <TableRow sx={{ "& th": { fontWeight: 600, color: "text.secondary", bgcolor: "#F8FAFC" } }}>
                  <TableCell>Date</TableCell>
                  <TableCell>Patient</TableCell>
                  {kind !== "doctorVisits" && kind !== "doctorBills" && <TableCell>Doctor</TableCell>}
                  {bills && <TableCell align="right">Total (LKR)</TableCell>}
                  {!bills && kind !== "noShows" && <TableCell align="right">Waited</TableCell>}
                  {!bills && kind !== "noShows" && <TableCell align="right">Consultation</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {shown.map((item) => (
                  <TableRow key={"billId" in item ? item.billId : item.queueId} sx={{ "& td": { py: 1.5 } }}>
                    <TableCell>{when(item.date, kind)}</TableCell>
                    <TableCell>{item.patientName}</TableCell>
                    {kind !== "doctorVisits" && kind !== "doctorBills" && <TableCell>{item.doctorName}</TableCell>}
                    {bills && <TableCell align="right">{formatMoney((item as BillItem).total)}</TableCell>}
                    {!bills && kind !== "noShows" && <TableCell align="right">{formatMinutes((item as VisitItem).waitingMinutes)}</TableCell>}
                    {!bills && kind !== "noShows" && <TableCell align="right">{formatMinutes((item as VisitItem).consultationMinutes)}</TableCell>}
                  </TableRow>
                ))}
                {bills && (
                  <TableRow sx={{ "& td": { fontWeight: 700, bgcolor: "#F8FAFC" } }}>
                    <TableCell colSpan={kind === "doctorBills" ? 2 : 3}>All {formatCount(data.total)} bills</TableCell>
                    <TableCell align="right">{formatMoney(data.sum)}</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}

          {data && data.total > 0 && phone && (
            <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
              {shown.map((item) => (
                <Box component="li" key={"billId" in item ? item.billId : item.queueId}
                  sx={{ px: 2, py: 1.5, borderBottom: "1px solid #E2E8F0", display: "flex", justifyContent: "space-between", gap: 2 }}>
                  <Box>
                    <Typography sx={{ fontWeight: 600 }}>{item.patientName}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {when(item.date, kind)}{kind !== "doctorVisits" && kind !== "doctorBills" ? ` · ${item.doctorName}` : ""}
                    </Typography>
                  </Box>
                  <Typography sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                    {bills ? formatMoney((item as BillItem).total)
                      : kind === "noShows" ? "" : `waited ${formatMinutes((item as VisitItem).waitingMinutes)}`}
                  </Typography>
                </Box>
              ))}
            </Box>
          )}
        </Box>

        {data && data.total > 0 && (
          <Stack direction="row" alignItems="center" justifyContent="space-between"
            sx={{ px: { xs: 2, sm: 3 }, py: 2, borderTop: "1px solid #E2E8F0" }}>
            <Typography variant="body2" color="text.secondary">
              {phone ? `1–${shown.length}` : `Showing ${from}–${to}`} of {formatCount(data.total)} · newest first
            </Typography>
            {phone ? (
              hasNext && <Button variant="outlined" onClick={() => setPage((p) => p + 1)} disabled={query.isFetching}>Load more</Button>
            ) : (
              <Stack direction="row" gap={1}>
                <Button variant="outlined" disabled={page === 0 || query.isFetching} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <Button variant="outlined" disabled={!hasNext || query.isFetching} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </Stack>
            )}
          </Stack>
        )}
      </Stack>
    </Drawer>
  );
}
