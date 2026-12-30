import { render, screen } from "@testing-library/react";
import VisitSummaryCard from "./VisitSummaryCard";

// Bug 6 (Bugs-2026-12-28): Today's Visit shows visit status, queue no and queue status.
describe("VisitSummaryCard", () => {
  test("shows the visit status, queue number and queue status of a linked visit", () => {
    render(
      <VisitSummaryCard time="09:10" doctorName="Nimal" status="OPEN" queueNumber={3} queueStatus="BOOKED" />
    );

    expect(screen.getByText("Visit status")).toBeInTheDocument();
    expect(screen.getByTestId("queue-number")).toHaveTextContent("3");
    expect(screen.getByText("Queue status")).toBeInTheDocument();
    expect(screen.queryByTestId("queue-status-empty")).not.toBeInTheDocument();
  });

  test("shows '-' for the queue fields of an older visit with no queue entry", () => {
    render(<VisitSummaryCard time="09:10" doctorName="Nimal" status="OPEN" queueNumber={null} queueStatus={null} />);

    expect(screen.getByTestId("queue-number")).toHaveTextContent("-");
    expect(screen.getByTestId("queue-status-empty")).toHaveTextContent("-");
  });

  test("offers check-in only while the queue entry is still booked", () => {
    const onCheckIn = jest.fn();
    const { rerender } = render(
      <VisitSummaryCard time="09:10" doctorName="Nimal" status="OPEN" queueStatus="BOOKED" onCheckIn={onCheckIn} />
    );
    expect(screen.getByText("Check-In Now")).toBeInTheDocument();

    rerender(
      <VisitSummaryCard
        time="09:10" doctorName="Nimal" status="OPEN" queueStatus="CHECKED_IN_WAITING" onCheckIn={onCheckIn}
      />
    );
    expect(screen.queryByText("Check-In Now")).not.toBeInTheDocument();
  });
});
