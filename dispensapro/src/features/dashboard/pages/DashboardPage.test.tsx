import { ReactNode } from "react";
import { Provider } from "react-redux";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import DashboardPage from "./DashboardPage";
import { dashboardService } from "../services/dashboardService";
import { PeriodInfo } from "../types";

// ---- Router: a small stand-in that keeps the address bar in state ----
const mockNavigate = jest.fn();
const mockSetParams = jest.fn();
let mockInitialSearch = "";
jest.mock("react-router-dom", () => {
  const React = require("react");
  return {
    useNavigate: () => mockNavigate,
    useSearchParams: () => {
      const [params, setParams] = React.useState(() => new URLSearchParams(mockInitialSearch));
      return [params, (next: URLSearchParams) => { mockSetParams(next.toString()); setParams(new URLSearchParams(next)); }];
    },
  };
}, { virtual: true }); // Jest here cannot resolve the router package itself

// The chart library does not load under Jest
jest.mock("../components/charts", () => ({
  RevenueLineChart: () => <div data-testid="revenue-chart" />,
  PatientsBarChart: () => <div data-testid="patients-chart" />,
}));

jest.mock("../services/dashboardService", () => ({
  periodParam: (p: string) => p.toLowerCase().replace("_", "-"),
  dashboardService: {
    doctorQueue: jest.fn(), doctorActivity: jest.fn(), doctorMoney: jest.fn(), doctorUnfinished: jest.fn(),
    doctorClinical: jest.fn(), doctorVisits: jest.fn(), doctorBills: jest.fn(),
    ownerMoney: jest.fn(), ownerRevenueSeries: jest.fn(), ownerFlow: jest.fn(), ownerDoctors: jest.fn(),
    ownerBills: jest.fn(), ownerVisits: jest.fn(), ownerNoShows: jest.fn(),
  },
}));
const service = dashboardService as jest.Mocked<typeof dashboardService>;

const today: PeriodInfo = {
  period: "TODAY", from: "2026-12-21T00:00:00", to: "2026-12-21T11:00:00",
  previousFrom: "2026-12-20T00:00:00", previousTo: "2026-12-20T11:00:00", runsToNow: true, now: "2026-12-21T11:00:00",
};
const month: PeriodInfo = {
  period: "THIS_MONTH", from: "2026-12-01T00:00:00", to: "2026-12-15T11:00:00",
  previousFrom: "2026-11-01T00:00:00", previousTo: "2026-11-15T11:00:00", runsToNow: true, now: "2026-12-15T11:00:00",
};
const up = (percent: number) => ({ change: "UP" as const, percent, difference: 1 });
const none = { change: "NONE" as const, percent: null, difference: 0 };

function givenMyDay() {
  service.doctorQueue.mockResolvedValue({
    now: "2026-12-21T11:00:00", waiting: 3, longestWaitMinutes: 30,
    next: { queueId: "q12", queueNumber: 12, patientId: "p1", patientName: "Kamala Silva", minutes: 30 },
    inConsultation: null,
  });
  service.doctorActivity.mockImplementation(async (period) => ({
    period: period === "TODAY" ? today : { ...month, period },
    patientsSeen: 12, patientsSeenChange: up(20), consultation: { minutes: 9.2, count: 12 },
  }));
  service.doctorMoney.mockResolvedValue({ period: today, feesEarned: 18500, feesEarnedChange: up(6), discountsGiven: 1200, paidBills: 11 });
  service.doctorUnfinished.mockResolvedValue({ items: [
    { kind: "CONSULTATION_NOT_COMPLETED", visitId: "v1", patientId: "p9", patientName: "Sunil Jayasinghe", since: "2026-12-20T16:40:00", inConsultationNow: false },
    { kind: "BILL_NOT_CALCULATED", visitId: "v2", patientId: "p8", patientName: "Anoma Dias", since: "2026-12-21T09:00:00", inConsultationNow: false },
  ] });
  service.doctorClinical.mockResolvedValue({
    period: today, topDiagnoses: [{ name: "Viral fever", count: 4 }, { name: "Gastritis", count: 2 }],
    completedConsultations: 6, patientsSeen: 12, newPatients: 3, returningPatients: 9,
  });
}

function givenClinic() {
  service.ownerMoney.mockImplementation(async (period) => ({
    period: period === "THIS_MONTH" ? month : today,
    revenue: 1250000, revenueChange: up(12), split: { doctorFees: 540000, medicine: 610000, treatments: 100000 },
    discountsGiven: 38000, paidBills: 412, averageBill: 3033.98, unpaidTotal: 15000, unpaidBills: 3,
  }));
  service.ownerRevenueSeries.mockResolvedValue({ period: today, bucket: "HOUR",
    points: [{ date: "2026-12-21", hour: 9, current: 5000, previous: 3000 }] });
  service.ownerFlow.mockResolvedValue({
    period: today, patientsSeen: 486, patientsSeenChange: up(9), newPatients: 74, returningPatients: 412,
    waiting: { minutes: 21, count: 486 }, waitingChange: { change: "DOWN", percent: -13, difference: -3 }, noShows: 11,
    bucket: "HOUR", patientsPerBucket: [{ date: "2026-12-21", hour: 9, count: 4 }],
    checkInsByHour: Array.from({ length: 24 }, (_, h) => (h >= 17 && h <= 18 ? 40 : h >= 8 && h <= 20 ? 10 : 0)),
  });
  service.ownerDoctors.mockResolvedValue({
    period: today,
    rows: [
      { doctorId: "d2", doctorName: "Dr. Shalini Wickrama", patientsSeen: 218, revenue: 560000, doctorFees: 240000, discounts: 17000, consultation: { minutes: 11, count: 218 }, waiting: { minutes: 24, count: 218 } },
      { doctorId: "d1", doctorName: "Dr. Nimal Perera", patientsSeen: 268, revenue: 690000, doctorFees: 300000, discounts: 21000, consultation: { minutes: 9, count: 268 }, waiting: { minutes: 19, count: 268 } },
    ],
    totals: { doctorId: null, doctorName: "All doctors", patientsSeen: 486, revenue: 1250000, doctorFees: 540000, discounts: 38000, consultation: { minutes: 10, count: 486 }, waiting: { minutes: 21, count: 486 } },
  });
}

const renderPage = (permissions: string[], search = "") => {
  mockInitialSearch = search;
  const state = { user: { userDetails: { permissions } } };
  const store = { getState: () => state, subscribe: () => () => undefined, dispatch: jest.fn() };
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  const wrap = (ui: ReactNode) => (
    <Provider store={store as never}><QueryClientProvider client={client}>{ui}</QueryClientProvider></Provider>
  );
  return render(wrap(<DashboardPage />));
};

const DOCTOR = ["DASHBOARD_DOCTOR_VIEW", "CONSULT_CREATE"];
const OWNER = ["DASHBOARD_OWNER_VIEW"];

beforeEach(() => {
  jest.clearAllMocks();
  givenMyDay();
  givenClinic();
});

describe("tabs by permission", () => {
  it("a doctor sees only My day", async () => {
    renderPage(DOCTOR);
    expect(await screen.findByText("Only your patients")).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Clinic" })).not.toBeInTheDocument();
    expect(service.ownerMoney).not.toHaveBeenCalled();
  });

  it("an owner who is not a doctor sees only Clinic", async () => {
    renderPage(OWNER);
    expect(await screen.findByText("All doctors")).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "My day" })).not.toBeInTheDocument();
    expect(service.doctorQueue).not.toHaveBeenCalled();
  });

  it("a doctor who owns the clinic sees both, My day first, and the period is kept when switching", async () => {
    renderPage([...DOCTOR, ...OWNER], "?period=this-month");
    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["My day", "Clinic"]);
    expect(screen.getByRole("tab", { name: "My day" })).toHaveAttribute("aria-selected", "true");

    fireEvent.click(screen.getByRole("tab", { name: "Clinic" }));

    await waitFor(() => expect(mockSetParams).toHaveBeenLastCalledWith("period=this-month&tab=clinic"));
    await waitFor(() => expect(service.ownerMoney).toHaveBeenCalledWith("THIS_MONTH"));
  });
});

describe("periods and dates", () => {
  it("shows the exact dates next to the selector and changes period in the address bar", async () => {
    renderPage(DOCTOR);
    expect(await screen.findByText("Mon 21 Dec · 00:00 – 11:00")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "This month" }));

    await waitFor(() => expect(mockSetParams).toHaveBeenLastCalledWith("tab=my-day&period=this-month"));
    await waitFor(() => expect(service.doctorActivity).toHaveBeenCalledWith("THIS_MONTH"));
  });

  it("every comparison names the dates it compares with", async () => {
    renderPage(DOCTOR);
    const patients = await screen.findByRole("region", { name: "Patients" });
    expect(await within(patients).findByText("vs yesterday by 11:00")).toBeInTheDocument();
    expect(within(patients).getByText("▲ 20%")).toBeInTheDocument();
    expect(within(patients).getByText("average of 12 patients")).toBeInTheDocument();
  });
});

describe("cards load on their own", () => {
  it("one failing card shows Retry while the others keep their figures", async () => {
    service.doctorMoney.mockRejectedValue(new Error("down"));
    renderPage(DOCTOR);

    const money = await screen.findByRole("region", { name: "My money" });
    expect(await within(money).findByText("Couldn't load this card", {}, { timeout: 4000 })).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Patients" })).getByText("12")).toBeInTheDocument();

    service.doctorMoney.mockResolvedValue({ period: today, feesEarned: 18500, feesEarnedChange: up(6), discountsGiven: 1200, paidBills: 11 });
    fireEvent.click(within(money).getByRole("button", { name: "Retry" }));
    expect(await within(money).findByText("18,500")).toBeInTheDocument();
  });

  it("shows plain empty states", async () => {
    service.doctorQueue.mockResolvedValue({ now: "2026-12-21T11:00:00", waiting: 0, longestWaitMinutes: null, next: null, inConsultation: null });
    service.doctorUnfinished.mockResolvedValue({ items: [] });
    service.doctorMoney.mockResolvedValue({ period: today, feesEarned: 0, feesEarnedChange: none, discountsGiven: 0, paidBills: 0 });
    renderPage(DOCTOR);

    expect(await screen.findByText("No one waiting")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start consultation" })).not.toBeInTheDocument();
    expect(await screen.findByText("All caught up")).toBeInTheDocument();
    const money = screen.getByRole("region", { name: "My money" });
    expect(await within(money).findByText("No paid bills today")).toBeInTheDocument();
    expect(within(money).queryByText(/vs yesterday/)).not.toBeInTheDocument();
  });
});

describe("My day actions", () => {
  it("Start consultation opens the workspace for the next patient", async () => {
    renderPage(DOCTOR);
    fireEvent.click(await screen.findByRole("button", { name: "Start consultation" }));
    expect(mockNavigate).toHaveBeenCalledWith("/consults?start=q12");
  });

  it("shows Resume while a consultation is in progress", async () => {
    service.doctorQueue.mockResolvedValue({
      now: "2026-12-21T11:00:00", waiting: 2, longestWaitMinutes: 22, next: null,
      inConsultation: { queueId: "q3", queueNumber: 3, patientId: "p3", patientName: "Ruwan Fernando", minutes: 14 },
    });
    renderPage(DOCTOR);
    expect(await screen.findByText("With Ruwan Fernando for 14 min")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Resume" }));
    expect(mockNavigate).toHaveBeenCalledWith("/consults");
  });

  it("unfinished work is listed oldest first and opens the patient's visits", async () => {
    renderPage(DOCTOR);
    const card = await screen.findByRole("region", { name: "Unfinished work" });
    const sunil = await within(card).findByText("Sunil Jayasinghe");
    expect(within(card).getByText(/Consultation started yesterday 16:40/)).toBeInTheDocument();
    fireEvent.click(sunil);
    expect(mockNavigate).toHaveBeenCalledWith("/visits?patientId=p9");
  });
});

describe("Clinic", () => {
  it("shows revenue with its split adding up and unpaid kept apart", async () => {
    renderPage(OWNER, "?period=this-month");
    const money = await screen.findByRole("region", { name: "Money" });
    expect(await within(money).findByText("1,250,000")).toBeInTheDocument();
    expect(within(money).getByText("= LKR 1,250,000")).toBeInTheDocument();
    expect(within(money).getByText("vs 1–15 Nov")).toBeInTheDocument();
    expect(within(money).getByText("Unpaid LKR 15,000 (not in revenue)")).toBeInTheDocument();
    expect(within(money).getByText("average of 412 bills")).toBeInTheDocument();
  });

  it("waiting time that dropped is shown in minutes", async () => {
    renderPage(OWNER);
    const flow = await screen.findByRole("region", { name: "Patient flow" });
    expect(await within(flow).findByText("▼ 3 min")).toBeInTheDocument();
    expect(within(flow).getByText(/busiest: 17:00–19:00/)).toBeInTheDocument();
  });

  it("doctor table is sorted by revenue with a totals row", async () => {
    renderPage(OWNER);
    const table = await screen.findByRole("table", { name: "Doctor performance" });
    const rows = within(table).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[0].textContent);
    expect(rows).toEqual(["Dr. Nimal Perera", "Dr. Shalini Wickrama", "All doctors"]);
  });

  it("clicking revenue lists the paid bills behind it", async () => {
    service.ownerBills.mockResolvedValue({
      period: month, total: 412, sum: 1250000, page: 0, size: 10,
      items: [{ billId: "b1", date: "2026-12-15T10:52:00", patientId: "p1", patientName: "Kamal Fernando", doctorName: "Dr. Nimal Perera", total: 3450 }],
    });
    renderPage(OWNER, "?period=this-month");
    fireEvent.click(await screen.findByRole("button", { name: "Revenue: open the records behind this number" }));

    expect(await screen.findByText("Paid bills · 1–15 Dec")).toBeInTheDocument();
    expect(screen.getByText("Kamal Fernando")).toBeInTheDocument();
    expect(service.ownerBills).toHaveBeenCalledWith("THIS_MONTH", "paid", { page: 0, size: 10 });
  });
});
