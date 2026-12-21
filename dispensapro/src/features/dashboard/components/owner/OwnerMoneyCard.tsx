import { Box, ButtonBase, Divider, Grid, Stack, Typography } from "@mui/material";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import DashboardCard from "../DashboardCard";
import Figure from "../Figure";
import InfoTip from "../InfoTip";
import ComparisonChip from "../ComparisonChip";
import { useDashboardCard } from "../../hooks/useDashboardCard";
import { dashboardService } from "../../services/dashboardService";
import { DEFINITIONS } from "../../definitions";
import { PeriodKey } from "../../types";
import { averageOf, formatCount, formatMoney, periodWords } from "../../utils/format";
import { useOpenRecords } from "../RecordsDrawer";

const SPLIT_COLORS = { doctorFees: "#0D47A1", medicine: "#4A8FE7", treatments: "#A9C8F5" };

export default function OwnerMoneyCard({ period }: { period: PeriodKey }) {
  const openRecords = useOpenRecords();
  const query = useDashboardCard("owner-money", period, () => dashboardService.ownerMoney(period));
  const paid = (figure: string) => () => openRecords({ kind: "paidBills", figure });

  return (
    <DashboardCard title="Money" icon={<PaymentsOutlinedIcon />} query={query}>
      {(m) => {
        const parts = [
          { key: "doctorFees" as const, label: "Doctor fees", value: m.split.doctorFees },
          { key: "medicine" as const, label: "Medicine", value: m.split.medicine },
          { key: "treatments" as const, label: "Treatments", value: m.split.treatments },
        ];
        const splitTotal = parts.reduce((s, p) => s + p.value, 0);
        return (
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 7 }}>
              <Figure
                label="Revenue"
                info={DEFINITIONS.revenue}
                prefix="LKR"
                value={formatMoney(m.revenue)}
                size="large"
                note={m.paidBills === 0 ? `No paid bills ${periodWords(period)}` : undefined}
                comparison={<ComparisonChip comparison={m.revenueChange} period={m.period} better="up" />}
                onOpen={paid("Revenue")}
              />
              {splitTotal > 0 && (
                <Box sx={{ mt: 2.5 }}>
                  <Box sx={{ display: "flex", height: 18, borderRadius: 1, overflow: "hidden", gap: "2px" }} aria-hidden>
                    {parts.filter((p) => p.value > 0).map((p) => (
                      <Box key={p.key} sx={{ width: `${(p.value / splitTotal) * 100}%`, bgcolor: SPLIT_COLORS[p.key] }} />
                    ))}
                  </Box>
                  <Stack direction={{ xs: "column", sm: "row" }} gap={{ xs: 0.5, sm: 2.5 }} sx={{ mt: 1.25 }} flexWrap="wrap" alignItems={{ sm: "center" }}>
                    {parts.map((p) => (
                      <Stack key={p.key} direction="row" alignItems="center" gap={0.75} justifyContent="space-between">
                        <Stack direction="row" alignItems="center" gap={0.75}>
                          <Box sx={{ width: 10, height: 10, bgcolor: SPLIT_COLORS[p.key], borderRadius: 0.5 }} />
                          <Typography variant="body2" color="text.secondary">{p.label}</Typography>
                        </Stack>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatMoney(p.value)}</Typography>
                      </Stack>
                    ))}
                    <Stack direction="row" alignItems="center">
                      <Typography variant="body2" color="text.secondary">= LKR {formatMoney(splitTotal)}</Typography>
                      <InfoTip label="the revenue split" text={DEFINITIONS.revenueSplit} />
                    </Stack>
                  </Stack>
                </Box>
              )}
            </Grid>
            <Grid size={{ xs: 12, md: 5 }} sx={{ borderLeft: { md: "1px solid #E2E8F0" }, pl: { md: 3 } }}>
              <Divider sx={{ display: { md: "none" }, mb: 2 }} />
              <Grid container spacing={2.5}>
                <Grid size={6}>
                  <Figure label="Discounts given" info={DEFINITIONS.discounts} prefix="LKR" size="small"
                    value={formatMoney(m.discountsGiven)} onOpen={paid("Discounts given")} />
                </Grid>
                <Grid size={6}>
                  <Figure label="Paid bills" info={DEFINITIONS.paidBills} size="small"
                    value={formatCount(m.paidBills)} onOpen={paid("Paid bills")} />
                </Grid>
                <Grid size={12}>
                  <Figure label="Average bill" info={DEFINITIONS.averageBill} prefix="LKR" size="small"
                    value={m.averageBill === null ? "—" : formatMoney(Math.round(m.averageBill))}
                    note={m.paidBills > 0 ? averageOf(m.paidBills, "bill") : "No paid bills to average"}
                    onOpen={paid("Average bill")} />
                </Grid>
                <Grid size={12}>
                  <Stack direction="row" alignItems="center">
                    <ButtonBase
                      onClick={() => openRecords({ kind: "unpaidBills", figure: "Unpaid" })}
                      aria-label={`Unpaid LKR ${formatMoney(m.unpaidTotal)}, not in revenue: open the unpaid bills`}
                      sx={{ px: 1.5, py: 0.75, borderRadius: 999, bgcolor: "#FEF3C7", color: "#92400E", fontWeight: 600, gap: 0.75 }}
                    >
                      <ErrorOutlineIcon sx={{ fontSize: 18 }} />
                      Unpaid LKR {formatMoney(m.unpaidTotal)} (not in revenue)
                    </ButtonBase>
                    <InfoTip label="Unpaid" text={DEFINITIONS.unpaid} />
                  </Stack>
                </Grid>
              </Grid>
            </Grid>
          </Grid>
        );
      }}
    </DashboardCard>
  );
}
