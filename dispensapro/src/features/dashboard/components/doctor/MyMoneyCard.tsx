import { Divider, Stack } from "@mui/material";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import DashboardCard from "../DashboardCard";
import Figure from "../Figure";
import ComparisonChip from "../ComparisonChip";
import { useDashboardCard } from "../../hooks/useDashboardCard";
import { dashboardService } from "../../services/dashboardService";
import { DEFINITIONS } from "../../definitions";
import { PeriodKey } from "../../types";
import { formatMoney, periodWords, plural } from "../../utils/format";
import { useOpenRecords } from "../RecordsDrawer";

export default function MyMoneyCard({ period }: { period: PeriodKey }) {
  const openRecords = useOpenRecords();
  const query = useDashboardCard("doctor-money", period, () => dashboardService.doctorMoney(period));
  const open = (figure: string) => () => openRecords({ kind: "doctorBills", figure });
  return (
    <DashboardCard title="My money" icon={<PaymentsOutlinedIcon />} query={query}>
      {(m) => (
        <Stack gap={2} divider={<Divider flexItem />}>
          <Figure
            label="Fees earned"
            info={DEFINITIONS.feesEarned}
            prefix="LKR"
            value={formatMoney(m.feesEarned)}
            size="large"
            note={m.paidBills === 0 ? `No paid bills ${periodWords(period)}` : `from ${plural(m.paidBills, "paid bill")}`}
            comparison={<ComparisonChip comparison={m.feesEarnedChange} period={m.period} better="up" />}
            onOpen={open("Fees earned")}
          />
          <Figure
            label="Discounts given"
            info={DEFINITIONS.discountsMine}
            prefix="LKR"
            value={formatMoney(m.discountsGiven)}
            onOpen={open("Discounts given")}
          />
        </Stack>
      )}
    </DashboardCard>
  );
}
