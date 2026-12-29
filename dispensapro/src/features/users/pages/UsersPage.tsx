import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Box, Chip, CircularProgress, FormControl, IconButton, InputLabel, MenuItem, Select, Stack, Tooltip, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import LockResetIcon from "@mui/icons-material/LockReset";
import BlockIcon from "@mui/icons-material/Block";
import RestoreIcon from "@mui/icons-material/SettingsBackupRestore";
import PageHeader from "../../../components/PageHeader";
import SectionCard from "../../../components/SectionCard";
import DataTable, { Column } from "../../../components/DataTable";
import DataTableToolbar from "../../../components/DataTableToolbar";
import DialogModal from "../../../components/DialogModal";
import { RootState } from "../../../store";
import { showSnackbar } from "../../../utils/showSnackbar";
import { positionLabel } from "../../../layouts/positionLabel";
import { useUsers } from "../hooks/useUsers";
import UserFormDialog from "../components/UserFormDialog";
import TemporaryPasswordDialog from "../components/TemporaryPasswordDialog";
import { UserRequest, UserResponseDto, userStatus } from "../types";

type Confirm = { kind: "reset" | "deactivate"; user: UserResponseDto } | null;

const errorText = (err: any, fallback: string) => err?.response?.data?.error || err?.message || fallback;

const STATUS_COLOR = {
  Active: "success",
  Deactivated: "default",
  "Must change password": "warning",
} as const;

/** Admin Users screen: list, add, edit, reset password, deactivate / reactivate. Needs USER_MANAGE. */
export default function UsersPage() {
  const { users, roles, loading, createUser, updateUser, resetPassword, setActive } = useUsers();
  const currentUserId = useSelector((state: RootState) => state.user.userDetails?.id);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<UserResponseDto | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [busy, setBusy] = useState(false);
  const [shownPassword, setShownPassword] = useState<{ username: string; password: string } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter(
      (u) =>
        (!q || `${u.fullName} ${u.username}`.toLowerCase().includes(q)) &&
        (!roleFilter || u.roles?.includes(roleFilter))
    );
  }, [users, search, roleFilter]);

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (user: UserResponseDto) => {
    setEditing(user);
    setFormOpen(true);
  };

  const handleSubmit = async (request: UserRequest) => {
    if (editing) {
      await updateUser(editing.id, request);
      showSnackbar("User saved", { severity: "success" });
      setFormOpen(false);
    } else {
      const created = await createUser(request);
      setFormOpen(false);
      if (created.temporaryPassword) {
        setShownPassword({ username: created.username, password: created.temporaryPassword });
      }
    }
  };

  const handleConfirm = async () => {
    if (!confirm || busy) return;
    setBusy(true);
    try {
      if (confirm.kind === "reset") {
        const password = await resetPassword(confirm.user.id);
        setShownPassword({ username: confirm.user.username, password });
      } else {
        await setActive(confirm.user.id, false);
        showSnackbar(`${confirm.user.fullName} is deactivated`, { severity: "success" });
      }
      setConfirm(null);
    } catch (err) {
      showSnackbar(errorText(err, "Could not complete the action"), { severity: "error" });
    } finally {
      setBusy(false);
    }
  };

  const reactivate = async (user: UserResponseDto) => {
    try {
      await setActive(user.id, true);
      showSnackbar(`${user.fullName} is active again`, { severity: "success" });
    } catch (err) {
      showSnackbar(errorText(err, "Could not reactivate the user"), { severity: "error" });
    }
  };

  const columns: Column[] = [
    {
      id: "fullName",
      label: "Name",
      sortable: true,
      render: (row: UserResponseDto) => (
        <Box>
          <Typography variant="body2" fontWeight={600}>
            {row.fullName}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {row.username}
          </Typography>
        </Box>
      ),
    },
    { id: "roles", label: "Roles", render: (row: UserResponseDto) => (row.roles ?? []).join(", ") || "-" },
    { id: "position", label: "Position", render: (row: UserResponseDto) => positionLabel(row) },
    {
      id: "status",
      label: "Status",
      render: (row: UserResponseDto) => {
        const status = userStatus(row);
        return <Chip size="small" label={status} color={STATUS_COLOR[status]} variant={status === "Deactivated" ? "outlined" : "filled"} />;
      },
    },
    {
      id: "actions",
      label: "Actions",
      align: "right",
      render: (row: UserResponseDto) => (
        <Stack direction="row" spacing={0.5} justifyContent="flex-end">
          <Tooltip title="Edit">
            <IconButton size="small" aria-label={`Edit ${row.username}`} onClick={() => openEdit(row)}>
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Reset password">
            <IconButton
              size="small"
              aria-label={`Reset password of ${row.username}`}
              onClick={() => setConfirm({ kind: "reset", user: row })}
            >
              <LockResetIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          {row.isActive === false ? (
            <Tooltip title="Reactivate">
              <IconButton size="small" color="success" aria-label={`Reactivate ${row.username}`} onClick={() => reactivate(row)}>
                <RestoreIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : (
            row.id !== currentUserId && (
              <Tooltip title="Deactivate">
                <IconButton
                  size="small"
                  color="error"
                  aria-label={`Deactivate ${row.username}`}
                  onClick={() => setConfirm({ kind: "deactivate", user: row })}
                >
                  <BlockIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )
          )}
        </Stack>
      ),
    },
  ];

  return (
    <Box>
      <PageHeader
        title="Users"
        subtitle="Add staff, change their roles, reset passwords and deactivate accounts."
        action={{ label: "Add user", onClick: openAdd, icon: <AddIcon /> }}
      />

      <SectionCard>
        <DataTableToolbar searchValue={search} onSearchChange={setSearch} searchPlaceholder="Search by name or username...">
          <FormControl size="small" sx={{ minWidth: 180 }}>
            <InputLabel id="role-filter-label">Role</InputLabel>
            <Select
              labelId="role-filter-label"
              label="Role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <MenuItem value="">All roles</MenuItem>
              {roles.map((r) => (
                <MenuItem key={r.id} value={r.name}>
                  {r.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </DataTableToolbar>

        {loading ? (
          <Box display="flex" justifyContent="center" alignItems="center" minHeight={200}>
            <CircularProgress />
          </Box>
        ) : (
          <DataTable columns={columns} rows={filtered} emptyText="No users found." />
        )}

        <Box mt={2}>
          <Typography variant="caption" color="text.secondary">
            Showing {filtered.length} of {users.length} users
          </Typography>
        </Box>
      </SectionCard>

      <UserFormDialog
        open={formOpen}
        user={editing}
        roles={roles}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSubmit}
      />

      <DialogModal
        open={confirm !== null}
        title={confirm?.kind === "reset" ? "Reset password?" : "Deactivate user?"}
        onClose={() => setConfirm(null)}
        onSave={handleConfirm}
        saveText={busy ? "Working..." : confirm?.kind === "reset" ? "Reset password" : "Deactivate"}
      >
        <Typography variant="body2">
          {confirm?.kind === "reset"
            ? `${confirm.user.fullName} gets a new temporary password and is signed out everywhere. They must choose a new password at their next login. The reset is recorded with your name.`
            : `${confirm?.user.fullName} can no longer log in and is signed out within 10 minutes. You can reactivate the account later.`}
        </Typography>
      </DialogModal>

      <TemporaryPasswordDialog
        username={shownPassword?.username ?? null}
        temporaryPassword={shownPassword?.password ?? null}
        onClose={() => setShownPassword(null)}
      />
    </Box>
  );
}
