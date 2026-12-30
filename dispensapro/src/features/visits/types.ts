/** The queue entry a visit was booked with; all three are null for an older, unlinked visit. */
export interface VisitQueueFields {
  queueEntryId?: string | null;
  queueNumber?: number | null;
  queueStatus?: string | null;
}

export interface VisitResponseDto extends VisitQueueFields {
    id: string;
    patientId: string;
    doctorId: string;
    status: string;
    createdAt: string;
}

/** Booking request: the backend creates the visit and its queue entry together, for today. */
export interface VisitRequestDto {
  patientId: string;
  doctorId: string;
}

export interface VisitBookingResponse {
  visitId: string;
  queueId: string;
  queueNumber: number;
}


export interface VisitPayload {
  patientId: string;
  doctorId: string;
}


export interface VisitNote {
  id: string;
  note: string;
  recordedById: string;
  recordedByFullName: string;
  recordedByDisplayPosition: string;
}

export interface Visit extends VisitQueueFields {
  id: string;
  patientId: string;
  doctorId: string;
  visitTime: string;
  status: string;
  doctorFee: number;
  createdAt: string;
  updatedAt?: string | null;
  createdById: string;
  notes?: VisitNote[];
}