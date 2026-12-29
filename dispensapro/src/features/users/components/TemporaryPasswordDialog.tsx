import { useState } from "react";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DialogModal from "../../../components/DialogModal";
import { showSnackbar } from "../../../utils/showSnackbar";

interface TemporaryPasswordDialogProps {
  /** Who the password is for; null closes the dialog. */
  username: string | null;
  temporaryPassword: string | null;
  onClose: () => void;
}

/** Shows a temporary password once, after Add user or Reset password. It is never shown again. */
export default function TemporaryPasswordDialog({ username, temporaryPassword, onClose }: TemporaryPasswordDialogProps) {
  const [copied, setCopied] = useState(false);
  const open = Boolean(username && temporaryPassword);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(temporaryPassword ?? "");
      setCopied(true);
    } catch {
      showSnackbar("Could not copy. Select the password and copy it by hand.", { severity: "warning" });
    }
  };

  const close = () => {
    setCopied(false);
    onClose();
  };

  return (
    <DialogModal open={open} title="Temporary password" onClose={close} hideCancel saveText="Done" onSave={close}>
      <Stack spacing={2} sx={{ pt: 1 }}>
        <Typography variant="body2">
          Give this password to <strong>{username}</strong>. They must choose their own password when they log in.
        </Typography>
        <Box
          sx={{ display: "flex", alignItems: "center", gap: 1, p: 1.5, borderRadius: 1, bgcolor: "action.hover" }}
        >
          <Typography
            data-testid="temporary-password"
            sx={{ fontFamily: "monospace", fontSize: 20, letterSpacing: 1, flexGrow: 1, userSelect: "all" }}
          >
            {temporaryPassword}
          </Typography>
          <Button size="small" startIcon={<ContentCopyIcon />} onClick={copy}>
            {copied ? "Copied" : "Copy"}
          </Button>
        </Box>
        <Alert severity="warning">Shown only once. The user must change it at first login.</Alert>
      </Stack>
    </DialogModal>
  );
}
