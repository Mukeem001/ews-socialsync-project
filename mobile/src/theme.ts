export const colors = {
  primary: "#6744F5",
  primaryDark: "#4B2BCB",
  primarySoft: "#F0ECFF",
  background: "#F6F4FB",
  surface: "#FFFFFF",
  ink: "#19162B",
  muted: "#77738C",
  mutedStrong: "#625E76",
  line: "#E8E4F1",
  success: "#14845D",
  successSoft: "#E8F7F0",
  danger: "#B9384A",
  dangerSoft: "#FFF0F1",
  warning: "#8C6412",
  warningSoft: "#FFF7E5",
  info: "#28638E",
  infoSoft: "#EAF5FF",
  // purane naam: existing screens tootengi nahi
  purple: "#6744F5",
  purpleLight: "#F0ECFF",
  green: "#14845D",
  greenLight: "#E8F7F0",
  red: "#B9384A",
  redLight: "#FFF0F1",
  amber: "#8C6412",
  amberLight: "#FFF7E5",
};

export type ThemeColors = typeof colors;
export type ThemeMode = "light" | "dark";

export const darkColors: ThemeColors = {
  ...colors,
  primaryDark: "#C2B2FF",
  primarySoft: "#2A2247",
  background: "#11101B",
  surface: "#1C1A29",
  ink: "#F7F5FF",
  muted: "#A19CB2",
  mutedStrong: "#C2BED0",
  line: "#353146",
  success: "#6BD9A7",
  successSoft: "#17382D",
  danger: "#FF8998",
  dangerSoft: "#40232D",
  warning: "#F0C36A",
  warningSoft: "#3A3020",
  info: "#7DC4F4",
  infoSoft: "#1D3040",
  purpleLight: "#2A2247",
  green: "#6BD9A7",
  greenLight: "#17382D",
  red: "#FF8998",
  redLight: "#40232D",
  amber: "#F0C36A",
  amberLight: "#3A3020",
};

export const radius = { sm: 10, md: 12, lg: 16, pill: 999 };

export const shadow = {
  card: {
    shadowColor: "#34256C",
    shadowOpacity: 0.055,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
};