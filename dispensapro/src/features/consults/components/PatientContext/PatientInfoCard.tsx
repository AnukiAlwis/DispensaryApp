import { ReactNode } from "react";
import { Avatar, Box, Chip, Tooltip, Typography } from "@mui/material";
import dayjs from "dayjs";
import { Patient } from "../../../patients/types";
import AllergyCell from "./AllergyCell";

interface PatientInfoCardProps {
  patient: Patient;
  queueNumber: number;
  /** When the patient was booked into the queue. */
  bookingTime?: string | null;
  canEditAllergies: boolean;
  onPatientChange: (patient: Patient) => void;
}

const DASH = "—";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box sx={{ minWidth: 0 }} data-testid={`fact-${label.toLowerCase().replace(/\s+/g, "-")}`}>
      <Typography variant="caption" sx={{ display: "block", color: "text.secondary", textTransform: "uppercase", letterSpacing: 0.5, fontWeight: 600 }}>
        {label}
      </Typography>
      <Typography component="div" variant="body2" sx={{ fontWeight: 500, wordBreak: "break-word" }}>
        {children}
      </Typography>
    </Box>
  );
}

const initials = (patient: Patient) =>
  `${patient.firstName?.charAt(0) ?? ""}${patient.lastName?.charAt(0) ?? ""}`.toUpperCase() || "?";

/**
 * The patient being consulted: a header (initials, "CURRENTLY CONSULTING" with a live dot, name,
 * queue pill) above a facts grid. The grid is 4 columns and drops to 2 on narrow widths.
 */
export default function PatientInfoCard({ patient, queueNumber, bookingTime, canEditAllergies, onPatientChange }: PatientInfoCardProps) {
  const visits = patient.visitsCount ?? 0;

  return (
    <Box
      data-testid="patient-info-card"
      sx={{ mb: 3, borderRadius: 2, overflow: "hidden", border: 1, borderColor: "divider", bgcolor: "background.paper", boxShadow: 1 }}
    >
      <Box
        sx={{
          px: 3,
          py: 2,
          bgcolor: "primary.main",
          color: "primary.contrastText",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 2, minWidth: 0 }}>
          <Avatar sx={{ bgcolor: "common.white", color: "primary.dark", fontWeight: 700, width: 44, height: 44 }}>
            {initials(patient)}
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Box
                component="span"
                data-testid="live-dot"
                aria-hidden
                sx={{
                  width: 9,
                  height: 9,
                  borderRadius: "50%",
                  bgcolor: "#4ade80",
                  animation: "livePulse 1.6s ease-in-out infinite",
                  "@keyframes livePulse": { "0%, 100%": { opacity: 1 }, "50%": { opacity: 0.35 } },
                  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
                }}
              />
              <Typography variant="caption" sx={{ letterSpacing: 1, fontWeight: 700, opacity: 0.9 }}>
                CURRENTLY CONSULTING
              </Typography>
            </Box>
            <Typography variant="h6" component="div" sx={{ fontWeight: 600, lineHeight: 1.25, wordBreak: "break-word", color: "common.white" }}>
              {patient.firstName} {patient.lastName}
            </Typography>
          </Box>
        </Box>
        <Chip
          label={`Queue #${queueNumber}`}
          sx={{ bgcolor: "common.white", color: "primary.dark", fontWeight: 700 }}
        />
      </Box>

      <Box
        sx={{
          p: 2.5,
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" },
        }}
      >
        <Fact label="Patient ID">
          {patient.id ? (
            <Tooltip title={patient.id}>
              <span>#{patient.id.slice(0, 8)}</span>
            </Tooltip>
          ) : (
            DASH
          )}
        </Fact>
        <Fact label="Age">{patient.age || DASH}</Fact>
        <Fact label="Gender">{patient.gender || DASH}</Fact>
        <Fact label="Phone">{patient.contact || DASH}</Fact>
        <Fact label="Booking">{bookingTime ? dayjs(bookingTime).format("DD MMM YYYY, hh:mm A") : DASH}</Fact>
        <Fact label="Visits">{visits === 0 ? "0 previous" : `${visits} previous`}</Fact>
        <Fact label="Last visit">{patient.lastVisitAt ? dayjs(patient.lastVisitAt).format("DD MMM YYYY") : DASH}</Fact>
        <Fact label="Allergies">
          <AllergyCell patient={patient} canEdit={canEditAllergies} onPatientChange={onPatientChange} />
        </Fact>
      </Box>
    </Box>
  );
}
