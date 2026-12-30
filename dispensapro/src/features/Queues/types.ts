export interface Queue {
  id: string;
  patientId: string;
  doctorId: string;
  patientName: string;
  doctorName: string;
  status:
    | "BOOKED"
    | "CHECKED_IN_WAITING"
    | "IN_PROGRESS"
    | "COMPLETED"
    | "SERVED"
    | "NO_SHOW"
    | "REMOVED";
  queueNumber: number;
  queueDate: string;
  createdAt: string;
  checkedInAt?: string | null;
  inProgressAt?: string | null;
  servedAt?: string | null;
  remarks?: string;
  /** The linked visit; null for an entry made before visits and queue entries were linked. */
  visitId?: string | null;
  /** Only in the start-consultation response. */
  prescriptionId?: string | null;
  /** Only in the start-consultation response. */
  billId?: string | null;
}
