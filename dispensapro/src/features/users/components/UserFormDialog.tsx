import { useEffect, useState } from "react";
import {
  Alert,
  Checkbox,
  FormControl,
  FormHelperText,
  InputLabel,
  ListItemText,
  MenuItem,
  OutlinedInput,
  Select,
  Stack,
  TextField,
} from "@mui/material";
import DialogModal from "../../../components/DialogModal";
import { RoleDto } from "../../../services/roleApiService";
import { DISPLAY_POSITIONS, DisplayPosition, UserRequest, UserResponseDto } from "../types";

interface UserFormDialogProps {
  open: boolean;
  /** The user being edited; null adds a new user. */
  user: UserResponseDto | null;
  roles: RoleDto[];
  onClose: () => void;
  onSubmit: (request: UserRequest) => Promise<void>;
}

interface FormState {
  username: string;
  fullName: string;
  email: string;
  phone: string;
  roleNames: string[];
  displayPosition: DisplayPosition | "";
  doctorCharge: string;
}

const PHONE = /^(\+94\d{9}|0\d{9})$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const emptyForm: FormState = {
  username: "",
  fullName: "",
  email: "",
  phone: "",
  roleNames: [],
  displayPosition: "",
  doctorCharge: "",
};

/** The same checks as the backend's UserRequestDto, so most mistakes are caught before saving. */
export const validateUserForm = (form: FormState, isNew: boolean): Partial<Record<keyof FormState, string>> => {
  const errors: Partial<Record<keyof FormState, string>> = {};
  if (isNew && (form.username.trim().length < 3 || form.username.trim().length > 50)) {
    errors.username = "3 to 50 characters";
  }
  if (!form.fullName.trim()) errors.fullName = "Required";
  if (!EMAIL.test(form.email.trim())) errors.email = "Enter a valid email";
  if (!PHONE.test(form.phone.trim())) errors.phone = "Format: 0XXXXXXXXX or +94XXXXXXXXX";
  if (form.roleNames.length === 0) errors.roleNames = "Choose at least one role";
  if (form.roleNames.includes("DOCTOR")) {
    const charge = Number(form.doctorCharge);
    if (form.doctorCharge.trim() === "" || Number.isNaN(charge) || charge < 100 || charge > 3000) {
      errors.doctorCharge = "Required for doctors: 100 to 3000";
    }
  }
  return errors;
};

export default function UserFormDialog({ open, user, roles, onClose, onSubmit }: UserFormDialogProps) {
  const isNew = user === null;
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setSubmitError(null);
    setForm(
      user
        ? {
            username: user.username,
            fullName: user.fullName ?? "",
            email: user.email ?? "",
            phone: user.phone ?? "",
            roleNames: user.roles ?? [],
            displayPosition: user.displayPosition ?? "",
            doctorCharge: user.doctorCharge != null ? String(user.doctorCharge) : "",
          }
        : emptyForm
    );
  }, [open, user]);

  const isDoctor = form.roleNames.includes("DOCTOR");
  const set = (field: keyof FormState) => (value: string | string[]) =>
    setForm((current) => ({ ...current, [field]: value }));

  const handleSave = async () => {
    const found = validateUserForm(form, isNew);
    setErrors(found);
    if (Object.keys(found).length > 0 || saving) return;

    setSaving(true);
    setSubmitError(null);
    try {
      await onSubmit({
        username: form.username.trim(),
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        roles: roles.filter((r) => form.roleNames.includes(r.name)).map((r) => ({ id: r.id, name: r.name })),
        displayPosition: form.displayPosition || null,
        doctorCharge: isDoctor ? Number(form.doctorCharge) : null,
      });
    } catch (err: any) {
      const data = err?.response?.data;
      // Field errors come back as { field: message }; others as { error }
      setSubmitError(data?.error || (data && typeof data === "object" ? Object.values(data).join(". ") : null) || err?.message || "Could not save the user");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DialogModal
      open={open}
      title={isNew ? "Add user" : "Edit user"}
      subtitle={isNew ? "A temporary password is created and shown once after saving." : undefined}
      onClose={onClose}
      onSave={handleSave}
      saveText={saving ? "Saving..." : isNew ? "Add user" : "Save changes"}
    >
      <Stack spacing={2} sx={{ pt: 1 }}>
        {submitError && <Alert severity="error">{submitError}</Alert>}
        <TextField
          label="Username"
          value={form.username}
          onChange={(e) => set("username")(e.target.value)}
          disabled={!isNew}
          helperText={errors.username ?? (isNew ? "Used to log in. Cannot be changed later." : "Cannot be changed")}
          error={Boolean(errors.username)}
          fullWidth
        />
        <TextField
          label="Full name"
          value={form.fullName}
          onChange={(e) => set("fullName")(e.target.value)}
          helperText={errors.fullName}
          error={Boolean(errors.fullName)}
          fullWidth
        />
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
          <TextField
            label="Email"
            value={form.email}
            onChange={(e) => set("email")(e.target.value)}
            helperText={errors.email}
            error={Boolean(errors.email)}
            fullWidth
          />
          <TextField
            label="Phone"
            value={form.phone}
            onChange={(e) => set("phone")(e.target.value)}
            helperText={errors.phone}
            error={Boolean(errors.phone)}
            fullWidth
          />
        </Stack>
        <FormControl fullWidth error={Boolean(errors.roleNames)}>
          <InputLabel id="user-roles-label">Roles</InputLabel>
          <Select
            labelId="user-roles-label"
            multiple
            value={form.roleNames}
            onChange={(e) => {
              const value = e.target.value;
              set("roleNames")(typeof value === "string" ? value.split(",") : value);
            }}
            input={<OutlinedInput label="Roles" />}
            renderValue={(selected) => (selected as string[]).join(", ")}
          >
            {roles.map((role) => (
              <MenuItem key={role.id} value={role.name}>
                <Checkbox checked={form.roleNames.includes(role.name)} />
                <ListItemText primary={role.name} />
              </MenuItem>
            ))}
          </Select>
          {errors.roleNames && <FormHelperText>{errors.roleNames}</FormHelperText>}
        </FormControl>
        <FormControl fullWidth>
          <InputLabel id="user-position-label">Position (shown in the top bar)</InputLabel>
          <Select
            labelId="user-position-label"
            value={form.displayPosition}
            label="Position (shown in the top bar)"
            onChange={(e) => set("displayPosition")(e.target.value as string)}
          >
            <MenuItem value="">
              <em>None</em>
            </MenuItem>
            {DISPLAY_POSITIONS.map((p) => (
              <MenuItem key={p} value={p}>
                {p}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        {isDoctor && (
          <TextField
            label="Doctor charge (Rs.)"
            type="number"
            value={form.doctorCharge}
            onChange={(e) => set("doctorCharge")(e.target.value)}
            helperText={errors.doctorCharge ?? "Fee added to each new visit's bill. 100 to 3000."}
            error={Boolean(errors.doctorCharge)}
            fullWidth
          />
        )}
      </Stack>
    </DialogModal>
  );
}
