import apiClient from "../../../services/apiClient";
import {
  BillItem, DoctorActivity, DoctorClinical, DoctorMoney, DoctorQueue, DoctorUnfinished,
  OwnerDoctors, OwnerFlow, OwnerMoney, PeriodKey, RecordsPage, RevenueSeries, VisitItem,
} from "../types";

// Each card shows its own error with Retry, so the global error snackbar is suppressed.
const QUIET = { suppressSnackbar: true };

/** The period as the backend reads it: TODAY -> today, THIS_WEEK -> this-week. */
export const periodParam = (period: PeriodKey) => period.toLowerCase().replace("_", "-");

const get = async <T,>(url: string, params: Record<string, string | number | undefined> = {}): Promise<T> => {
  const res = await apiClient.get<T>(url, { ...QUIET, params });
  return res.data;
};

export interface PageParams {
  page: number;
  size: number;
}

export const dashboardService = {
  // My day: always the signed-in doctor
  doctorQueue: () => get<DoctorQueue>("/dashboard/doctor/queue"),
  doctorActivity: (period: PeriodKey) => get<DoctorActivity>("/dashboard/doctor/activity", { period: periodParam(period) }),
  doctorMoney: (period: PeriodKey) => get<DoctorMoney>("/dashboard/doctor/money", { period: periodParam(period) }),
  doctorUnfinished: () => get<DoctorUnfinished>("/dashboard/doctor/unfinished"),
  doctorClinical: (period: PeriodKey) => get<DoctorClinical>("/dashboard/doctor/clinical", { period: periodParam(period) }),
  doctorVisits: (period: PeriodKey, { page, size }: PageParams) =>
    get<RecordsPage<VisitItem>>("/dashboard/doctor/visits", { period: periodParam(period), page, size }),
  doctorBills: (period: PeriodKey, { page, size }: PageParams) =>
    get<RecordsPage<BillItem>>("/dashboard/doctor/bills", { period: periodParam(period), page, size }),

  // Clinic: the whole clinic
  ownerMoney: (period: PeriodKey) => get<OwnerMoney>("/dashboard/owner/money", { period: periodParam(period) }),
  ownerRevenueSeries: (period: PeriodKey) => get<RevenueSeries>("/dashboard/owner/revenue-series", { period: periodParam(period) }),
  ownerFlow: (period: PeriodKey) => get<OwnerFlow>("/dashboard/owner/flow", { period: periodParam(period) }),
  ownerDoctors: (period: PeriodKey) => get<OwnerDoctors>("/dashboard/owner/doctors", { period: periodParam(period) }),
  ownerBills: (period: PeriodKey, status: "paid" | "unpaid", { page, size }: PageParams) =>
    get<RecordsPage<BillItem>>("/dashboard/owner/bills", { period: periodParam(period), status, page, size }),
  ownerVisits: (period: PeriodKey, doctorId: string | undefined, { page, size }: PageParams) =>
    get<RecordsPage<VisitItem>>("/dashboard/owner/visits", { period: periodParam(period), doctorId, page, size }),
  ownerNoShows: (period: PeriodKey, { page, size }: PageParams) =>
    get<RecordsPage<VisitItem>>("/dashboard/owner/no-shows", { period: periodParam(period), page, size }),
};
