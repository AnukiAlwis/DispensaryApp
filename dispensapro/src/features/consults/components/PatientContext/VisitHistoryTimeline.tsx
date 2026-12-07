import { ReactNode, useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, CircularProgress, Typography } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import dayjs from "dayjs";
import { VisitHistoryItem } from "../../../patients/types";
import { patientService } from "../../../patients/services/patientService";
import { apiErrorMessage } from "../../../patients/utils/allergies";

interface VisitHistoryTimelineProps {
  patientId: string;
}

const PAGE_SIZE = 20;

const hasText = (v?: string | null) => !!v && v.trim().length > 0;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box sx={{ mb: 1.25 }}>
      <Typography variant="caption" sx={{ display: "block", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, color: "text.secondary" }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

const Para = ({ children }: { children: ReactNode }) => (
  <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
    {children}
  </Typography>
);

/** The clinical detail of one visit. A section with no data is not shown at all. */
function VisitDetail({ visit }: { visit: VisitHistoryItem }) {
  const d = visit.clinicalDetail;
  const diagnosisRows = [
    ["Presenting complaint", d?.presentingComplaint],
    ["Examination findings", d?.examinationFindings],
    ["Working diagnosis", d?.workingDiagnosis],
  ].filter(([, v]) => hasText(v as string));

  const investigations = (d?.investigations ?? []).filter((i) => hasText(i.test));
  const treatments = (d?.treatments ?? []).filter((t) => hasText(t.name));
  const outside = (d?.outsidePrescription ?? []).filter((o) => hasText(o.drug));
  const notes = (visit.notes ?? []).filter(hasText);

  return (
    <Box data-testid="visit-detail" sx={{ mt: 1 }}>
      {diagnosisRows.length > 0 && (
        <Section title="Preliminary Diagnosis">
          {diagnosisRows.map(([label, value]) => (
            <Para key={label as string}>
              <b>{label}:</b> {value}
            </Para>
          ))}
        </Section>
      )}

      {investigations.length > 0 && (
        <Section title="Investigations">
          {investigations.map((i, idx) => (
            <Para key={idx}>
              {i.test}
              {hasText(i.notes) ? ` — ${i.notes}` : ""}
            </Para>
          ))}
        </Section>
      )}

      {treatments.length > 0 && (
        <Section title="Treatments">
          {treatments.map((t, idx) => (
            <Para key={idx}>
              {t.name}
              {hasText(t.notes) ? ` — ${t.notes}` : ""}
            </Para>
          ))}
        </Section>
      )}

      {hasText(d?.adviceToPatient) && (
        <Section title="Advice to patient">
          <Para>{d.adviceToPatient}</Para>
        </Section>
      )}

      {visit.prescription.length > 0 && (
        <Section title="Prescription">
          {visit.prescription.map((p, idx) => (
            <Para key={idx}>
              {[p.drug, p.dose, p.frequency, p.days != null ? `${p.days} day${p.days === 1 ? "" : "s"}` : null].filter(Boolean).join(" · ")}
            </Para>
          ))}
        </Section>
      )}

      {outside.length > 0 && (
        <Section title="Outside prescription">
          {outside.map((o, idx) => (
            <Para key={idx}>
              {[o.drug, o.dose, o.frequency, o.days != null ? `${o.days} day${o.days === 1 ? "" : "s"}` : null].filter(Boolean).join(" · ")}
            </Para>
          ))}
        </Section>
      )}

      {notes.length > 0 && (
        <Section title="Notes">
          {notes.map((n, idx) => (
            <Para key={idx}>{n}</Para>
          ))}
        </Section>
      )}
    </Box>
  );
}

/**
 * Previous visits, newest first, as a vertical timeline. Each visit shows its date, doctor and
 * diagnosis and expands to its clinical detail. The latest visit opens by default and the others
 * can be opened independently. In-progress and cancelled visits are never listed (the server only
 * returns completed ones).
 */
export default function VisitHistoryTimeline({ patientId }: VisitHistoryTimelineProps) {
  const [visits, setVisits] = useState<VisitHistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const load = useCallback(
    async (nextPage: number) => {
      setLoading(true);
      setError("");
      try {
        const result = await patientService.getVisitHistory(patientId, nextPage, PAGE_SIZE);
        setVisits((prev) => (nextPage === 0 ? result.items : [...prev, ...result.items]));
        setTotal(result.total);
        setPage(nextPage);
        // the latest visit opens by default, only when the list first loads
        if (nextPage === 0 && result.items.length > 0) {
          setExpanded(new Set([result.items[0].visitId]));
        }
      } catch (err) {
        setError(apiErrorMessage(err, "Could not load the visit history."));
      } finally {
        setLoading(false);
      }
    },
    [patientId]
  );

  useEffect(() => {
    setVisits([]);
    setExpanded(new Set());
    void load(0);
  }, [load]);

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Box data-testid="visit-history" sx={{ border: 1, borderColor: "divider", borderRadius: 2, bgcolor: "background.paper", p: 2 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", mb: 1.5 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          Visit History
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {total} {total === 1 ? "visit" : "visits"}
        </Typography>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}

      {!loading && !error && visits.length === 0 && (
        <Typography color="text.secondary" variant="body2">
          No previous visits
        </Typography>
      )}

      <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0 }} aria-label="Previous visits">
        {visits.map((visit, index) => {
          const isOpen = expanded.has(visit.visitId);
          const last = index === visits.length - 1;
          const summary = [visit.doctorName, hasText(visit.workingDiagnosis) ? visit.workingDiagnosis : null].filter(Boolean).join(" · ");
          return (
            <Box component="li" key={visit.visitId} data-testid="visit-item" sx={{ position: "relative", pl: 3, pb: last ? 0 : 2 }}>
              {/* the timeline line and dot */}
              {!last && <Box aria-hidden sx={{ position: "absolute", left: 5, top: 14, bottom: 0, width: 2, bgcolor: "divider" }} />}
              <Box aria-hidden sx={{ position: "absolute", left: 0, top: 6, width: 12, height: 12, borderRadius: "50%", bgcolor: index === 0 ? "primary.main" : "grey.400" }} />

              <Box
                component="button"
                type="button"
                onClick={() => toggle(visit.visitId)}
                aria-expanded={isOpen}
                aria-controls={`visit-detail-${visit.visitId}`}
                sx={{
                  display: "flex",
                  width: "100%",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1,
                  p: 0,
                  border: 0,
                  bgcolor: "transparent",
                  cursor: "pointer",
                  textAlign: "left",
                  font: "inherit",
                  color: "inherit",
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="subtitle2">{dayjs(visit.visitTime).format("DD MMM YYYY")}</Typography>
                  {summary && (
                    <Typography variant="body2" color="text.secondary" sx={{ wordBreak: "break-word" }}>
                      {summary}
                    </Typography>
                  )}
                </Box>
                <ExpandMoreIcon sx={{ transition: "transform 0.2s", transform: isOpen ? "rotate(180deg)" : "none", flexShrink: 0 }} />
              </Box>

              <Box id={`visit-detail-${visit.visitId}`} hidden={!isOpen}>
                {isOpen && <VisitDetail visit={visit} />}
              </Box>
            </Box>
          );
        })}
      </Box>

      {loading && (
        <Box sx={{ display: "flex", justifyContent: "center", py: 2 }}>
          <CircularProgress size={22} aria-label="Loading visit history" />
        </Box>
      )}

      {!loading && visits.length < total && (
        <Box sx={{ display: "flex", justifyContent: "center", mt: 1.5 }}>
          <Button size="small" onClick={() => void load(page + 1)}>
            Load more
          </Button>
        </Box>
      )}
    </Box>
  );
}
