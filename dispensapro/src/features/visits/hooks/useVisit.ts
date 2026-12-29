import { useState } from 'react';
import { visitService } from '../services/visitService';
import { queueService } from '../../Queues/services/QueueService';
import { Queue } from '../../Queues/types';
import { VisitPayload, VisitResponseDto } from '../types';

/** Books the patient and returns the new queue entry (for the "queue number assigned" message). */
type CreateVisitFunction = (payload: VisitPayload) => Promise<Queue>;

interface UseCreateVisitResult {
  isCreating: boolean;
  error: Error | null;
  createVisit: CreateVisitFunction;
}


//
// ---------------------------
// Hook 1: useCreateVisit
// ---------------------------

export const useCreateVisit = (): UseCreateVisitResult => {
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const createVisit: CreateVisitFunction = async ({ patientId, doctorId }) => {
    setIsCreating(true);
    setError(null);
    try {
      const booking = await visitService.create({ patientId, doctorId });
      return await queueService.getById(booking.queueId);
    } catch (err: any) {
      // Re-thrown so the dialog shows the reason (nothing was saved: booking is one transaction)
      setError(err);
      throw err;
    } finally {
      setIsCreating(false);
    }
  };


  return { isCreating, error, createVisit };
};


//
// ---------------------------
// Hook 2: useGetVisitsByPatientId
// ---------------------------

interface UseGetVisitsByPatientIdResult {
  visits: VisitResponseDto[];
  loading: boolean;
  error: Error | null;
  fetchVisits: (patientId: string) => Promise<void>;
}

export const useGetVisitsByPatientId = (): UseGetVisitsByPatientIdResult => {
  const [visits, setVisits] = useState<VisitResponseDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchVisits = async (patientId: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await visitService.getAllByPatientId(patientId);
      setVisits(response);
    } catch (err: any) {
      console.error('Failed to fetch visits:', err);
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  return { visits, loading, error, fetchVisits };
};