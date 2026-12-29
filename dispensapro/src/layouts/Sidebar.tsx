import type React from "react";
import {
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Toolbar,
  Box,
  Button,
  Collapse,
  Typography,
  Divider,
} from "@mui/material";
import PeopleIcon from "@mui/icons-material/People";
import LocalPharmacyIcon from "@mui/icons-material/LocalPharmacy";
import AssignmentIcon from "@mui/icons-material/Assignment";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import FrontHandIcon from "@mui/icons-material/FrontHand";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import ManageAccountsOutlinedIcon from "@mui/icons-material/ManageAccountsOutlined";
import AdminPanelSettingsOutlinedIcon from "@mui/icons-material/AdminPanelSettingsOutlined";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import { Link, useLocation } from "react-router-dom";
import { useState } from "react";
import CheckInDialog from "../features/visits/components/CheckInDialog";
import { Can } from "../components/Can";
import { useHasPermission } from "../hooks/usePermissions";
import "./Sidebar.css";

const drawerWidth = 260;
const SIDEBAR_BG = "#0B1531";
const SIDEBAR_TEXT = "#CBD5E1";
const SIDEBAR_ACTIVE_BG = "rgba(59, 130, 246, 0.18)";
const SIDEBAR_ACTIVE_TEXT = "#FFFFFF";
const SIDEBAR_HOVER_BG = "rgba(255, 255, 255, 0.06)";

interface SidebarProps {
  isMobile: boolean;
  open: boolean;
  onToggle: () => void;
}

export default function Sidebar({ isMobile, open, onToggle }: SidebarProps) {
  const location = useLocation();
  const [openPharmacy, setOpenPharmacy] = useState(false);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const canViewQueue = useHasPermission("QUEUE_VIEW");
  const canManageQueue = useHasPermission("QUEUE_MANAGE");
  const canCheckIn = useHasPermission("QUEUE_CHECKIN");
  const canViewPharmacy = useHasPermission("PHARMACY_VIEW");
  const canManagePharmacy = useHasPermission("PHARMACY_MANAGE");
  const canAccessPharmacy = canViewPharmacy && canManagePharmacy;
  const handleTogglePharmacy = () => setOpenPharmacy((prev) => !prev);

  const navLinks: {
    label: string;
    path?: string;
    icon: React.ReactElement;
    permission?: string;
    /** Shown when the user has any of these. */
    permissions?: string[];
    children?: { label: string; path: string; permission: string }[];
  }[] = [
    { label: "Dashboard", path: "/dashboard", icon: <DashboardOutlinedIcon />, permissions: ["DASHBOARD_DOCTOR_VIEW", "DASHBOARD_OWNER_VIEW"] },
    { label: "Patients", path: "/patients", icon: <PeopleIcon />, permission: "PATIENT_VIEW" },
    {
      label: "Pharmacy",
      icon: <LocalPharmacyIcon />,
      permission: "PHARMACY_VIEW",
      children: [
        { label: "Medicine Management", path: "/pharmacy/medicine", permission: "PHARMACY_MANAGE" },
        { label: "Distributors", path: "/pharmacy/distributors", permission: "PHARMACY_MANAGE" },
        { label: "Supply Management", path: "/pharmacy/supply", permission: "PHARMACY_MANAGE" },
      ],
    },
    { label: "Dispense & Billing", path: "/dispensing", icon: <LocalPharmacyIcon />, permission: "PRESCRIPTION_DISPENSE" },
    { label: "Consults", path: "/consults", icon: <AssignmentIcon />, permission: "CONSULT_VIEW" },
    { label: "Users", path: "/users", icon: <ManageAccountsOutlinedIcon />, permission: "USER_MANAGE" },
    { label: "Roles", path: "/roles", icon: <AdminPanelSettingsOutlinedIcon />, permission: "ROLE_MANAGE" },
  ];

  const drawerContent = (
    <Box className="sidebar-container" sx={{ bgcolor: SIDEBAR_BG, color: SIDEBAR_TEXT }}>
      {/* Logo / Title */}
      <Toolbar className="sidebar-toolbar" sx={{ minHeight: 100, px: 10, pt:2, pb:2, justifyContent: "center", borderTop: "1px solid rgba(255, 255, 255, 0.1)", borderBottom: "1px solid rgba(255, 255, 255, 0.1)" }}>
        <Box display="flex" flexDirection="column" alignItems="center" gap={1}>
          <img src="/DispensaProLogo.png" alt="App Logo" className="sidebar-logo"  height={120}/>
          <Typography variant="h6" sx={{ fontWeight: 700, color: "#fff", fontSize: "1.1rem" }}>
            DispensaPRO
          </Typography>
        </Box>
      </Toolbar>

      <Divider sx={{ borderColor: "rgba(255, 255, 255, 0.1)" }} />

      <Box sx={{ px: 2, py: 1 }}>
        <Typography variant="caption" sx={{ color: "#64748B", fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", fontSize: "0.65rem" }}>
          Management
        </Typography>
      </Box>

      {/* Navigation */}
      <List sx={{ flexGrow: 1, overflowY: "auto", px: 1.5 }}>
        {navLinks.map((link) => {
          if (!link.children) {
            const isActive = location.pathname === link.path;
            return (
              <Can key={link.path} permission={link.permission} permissions={link.permissions}>
                <ListItem disablePadding sx={{ mb: 0.5 }}>
                  <ListItemButton
                    component={Link}
                    to={link.path ?? "/"}
                    selected={isActive}
                    onClick={() => isMobile && onToggle()}
                    sx={{
                      borderRadius: "10px",
                      py: 1,
                      px: 1.5,
                      transition: "all 0.2s ease",
                      color: isActive ? SIDEBAR_ACTIVE_TEXT : SIDEBAR_TEXT,
                      bgcolor: isActive ? SIDEBAR_ACTIVE_BG : "transparent",
                      "&:hover": {
                        bgcolor: isActive ? SIDEBAR_ACTIVE_BG : SIDEBAR_HOVER_BG,
                        color: "#fff",
                      },
                      "&.Mui-selected": {
                        bgcolor: SIDEBAR_ACTIVE_BG,
                        color: SIDEBAR_ACTIVE_TEXT,
                        "&:hover": {
                          bgcolor: SIDEBAR_ACTIVE_BG,
                        },
                      },
                    }}
                  >
                    <Box className="sidebar-icon" sx={{ color: "inherit" }}>
                      {link.icon}
                    </Box>
                    <ListItemText
                      primary={link.label}
                      primaryTypographyProps={{
                        fontSize: "0.9rem",
                        fontWeight: isActive ? 600 : 500,
                      }}
                    />
                  </ListItemButton>
                </ListItem>
              </Can>
            );
          }

          // Pharmacy collapsible section
          const isActiveParent =
            link.children?.some((child) => location.pathname === child.path) ||
            openPharmacy;

          if (link.label === "Pharmacy" && !canAccessPharmacy) {
            return null;
          }

          return (
            <Can key={link.label} permission={link.permission}>
              <Box>
                <ListItem disablePadding sx={{ mb: 0.5 }}>
                  <ListItemButton
                    onClick={handleTogglePharmacy}
                    sx={{
                      py: 1,
                      px: 1.5,
                      transition: "all 0.2s ease",
                      color: isActiveParent ? SIDEBAR_ACTIVE_TEXT : SIDEBAR_TEXT,
                      bgcolor: isActiveParent ? SIDEBAR_ACTIVE_BG : "transparent",
                      "&:hover": {
                        bgcolor: isActiveParent ? SIDEBAR_ACTIVE_BG : SIDEBAR_HOVER_BG,
                        color: "#fff",
                      },
                    }}
                  >
                    <Box className="sidebar-icon" sx={{ color: "inherit" }}>
                      {link.icon}
                    </Box>
                    <ListItemText
                      primary={link.label}
                      primaryTypographyProps={{
                        fontSize: "0.9rem",
                        fontWeight: isActiveParent ? 600 : 500,
                      }}
                    />
                    {openPharmacy ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                  </ListItemButton>
                </ListItem>

                <Collapse in={openPharmacy} timeout="auto" unmountOnExit>
                  <List component="div" disablePadding>
                    {link.children.map((child) => {
                      const isActive = location.pathname === child.path;
                      return (
                        <Can key={child.path} permission={child.permission}>
                          <ListItem disablePadding sx={{ mb: 0.5 }}>
                            <ListItemButton
                              component={Link}
                              to={child.path}
                              selected={isActive}
                              onClick={() => isMobile && onToggle()}
                              sx={{
                                pl: 5.5,
                                py: 0.8,
                                mx: 1,
                                transition: "all 0.2s ease",
                                color: isActive ? SIDEBAR_ACTIVE_TEXT : SIDEBAR_TEXT,
                                bgcolor: isActive ? SIDEBAR_ACTIVE_BG : "transparent",
                                "&:hover": {
                                  bgcolor: isActive ? SIDEBAR_ACTIVE_BG : SIDEBAR_HOVER_BG,
                                  color: "#fff",
                                },
                              }}
                            >
                              <ListItemText
                                primary={child.label}
                                primaryTypographyProps={{
                                  fontSize: "0.85rem",
                                  fontWeight: isActive ? 600 : 500,
                                }}
                              />
                            </ListItemButton>
                          </ListItem>
                        </Can>
                      );
                    })}
                  </List>
                </Collapse>
              </Box>
            </Can>
          );
        })}
      </List>

      {/* Settings: clinic-wide configuration, doctors and admins */}
      <Can permission="CLINICAL_TERMS_MANAGE">
        <List sx={{ px: 1.5, pb: 1, borderTop: "1px solid rgba(255,255,255,0.08)", pt: 1 }}>
          <ListItem disablePadding>
            <ListItemButton
              component={Link}
              to="/settings"
              selected={location.pathname.startsWith("/settings")}
              onClick={() => isMobile && onToggle()}
              sx={{
                borderRadius: "10px",
                py: 1,
                px: 1.5,
                color: location.pathname.startsWith("/settings") ? SIDEBAR_ACTIVE_TEXT : SIDEBAR_TEXT,
                "&:hover": { bgcolor: SIDEBAR_HOVER_BG, color: "#fff" },
                "&.Mui-selected, &.Mui-selected:hover": { bgcolor: SIDEBAR_ACTIVE_BG, color: SIDEBAR_ACTIVE_TEXT },
              }}
            >
              <Box className="sidebar-icon" sx={{ color: "inherit" }}>
                <SettingsOutlinedIcon />
              </Box>
              <ListItemText
                primary="Settings"
                primaryTypographyProps={{ fontSize: "0.9rem", fontWeight: location.pathname.startsWith("/settings") ? 600 : 500 }}
              />
            </ListItemButton>
          </ListItem>
        </List>
      </Can>

      {/* Bottom Buttons */}
      <Box className="sidebar-footer" sx={{ bgcolor: "rgba(0,0,0,0.15)", borderColor: "rgba(255,255,255,0.08)" }}>
        {canCheckIn && (
          <Button
            variant="contained"
            className="sidebar-btn checkin-btn"
            fullWidth
            startIcon={<FrontHandIcon />}
            sx={{ my: 0.6, bgcolor: "#1D4ED8", "&:hover": { bgcolor: "#2563EB" } }}
            onClick={() => setCheckInOpen(true)}
          >
            Check-In
          </Button>
        )}
        <Can permission="PRESCRIPTION_DISPENSE">
          <Button
            variant="contained"
            className="sidebar-btn LocalPharmacy-btn"
            fullWidth
            startIcon={<LocalPharmacyIcon />}
            component={Link}
            to="/dispensing"
            sx={{ my: 0.6, bgcolor: "#0F766E", "&:hover": { bgcolor: "#115E59" } }}
          >
            Dispense
          </Button>
        </Can>
      </Box>

      <CheckInDialog open={checkInOpen} onClose={() => setCheckInOpen(false)} />
    </Box>
  );

  // ---- Mobile Drawer ----
  if (isMobile) {
    return (
      <Drawer
        variant="temporary"
        open={open}
        onClose={onToggle}
        ModalProps={{ keepMounted: true }}
        sx={{
          "& .MuiDrawer-paper": {
            width: drawerWidth,
            bgcolor: SIDEBAR_BG,
            color: SIDEBAR_TEXT,
            boxShadow: "2px 0 16px rgba(0,0,0,0.25)",
            borderRight: "none",
            borderRadius: 0,
          },
        }}
      >
        {drawerContent}
      </Drawer>
    );
  }

  // ---- Desktop Drawer ----
  return (
    <Drawer
      variant={open ? "permanent" : "temporary"}
      open={open}
      sx={{
        width: open ? drawerWidth : 0,
        flexShrink: 0,
        "& .MuiDrawer-paper": {
          width: drawerWidth,
          bgcolor: SIDEBAR_BG,
          color: SIDEBAR_TEXT,
          borderRight: "none",
          boxShadow: "2px 0 16px rgba(0,0,0,0.12)",
          transition: "width 0.3s ease",
          overflowX: "hidden",
          borderRadius: 0,
        },
      }}
    >
      {drawerContent}
    </Drawer>
  );
}
