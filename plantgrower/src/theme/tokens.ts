// Design tokens — spec §16. Import these everywhere instead of
// scattering raw hex values or magic numbers through components.

export const colors = {
  bg: "#F7F9F7",
  surface: "#FFFFFF",
  primary: "#5E9A78",
  primaryPressed: "#4E856699", // includes alpha per spec table
  textPrimary: "#1E2622",
  textSecondary: "#6B746E",
  border: "#E6EAE7",
  thriving: "#5E9A78",
  needsCare: "#C9962B",
  dying: "#C25B4E",
} as const;

export const typography = {
  fontFamily: "Heebo_400Regular", // Hebrew + Latin, via @expo-google-fonts/heebo
  fontFamilyBold: "Heebo_700Bold",
  display: { fontSize: 28, fontWeight: "700" as const },
  title: { fontSize: 20, fontWeight: "700" as const },
  body: { fontSize: 16, fontWeight: "400" as const },
  caption: { fontSize: 13, fontWeight: "400" as const },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const; // 8-pt grid per spec §16.3

export const radii = {
  sm: 12,
  md: 16,
} as const; // "soft rounded corners (12–16px)"

export const shadow = {
  // Subtle shadows only, per spec — keep opacity low.
  card: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
};

export const healthStatusColor = {
  thriving: colors.thriving,
  needs_care: colors.needsCare,
  dying: colors.dying,
} as const;
