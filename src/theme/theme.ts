import { createTheme } from "@mui/material/styles";
import { brand, easeCss, fonts } from "@/theme/tokens";

declare module "@mui/material/styles" {
  interface Palette {
    brand: typeof brand;
  }
  interface PaletteOptions {
    brand?: typeof brand;
  }
  interface TypographyVariants {
    eyebrow: React.CSSProperties;
    eyebrowSm: React.CSSProperties;
    display: React.CSSProperties;
  }
  interface TypographyVariantsOptions {
    eyebrow?: React.CSSProperties;
    eyebrowSm?: React.CSSProperties;
    display?: React.CSSProperties;
  }
}

declare module "@mui/material/Typography" {
  interface TypographyPropsVariantOverrides {
    eyebrow: true;
    eyebrowSm: true;
    display: true;
  }
}

const eyebrow = {
  fontFamily: fonts.body,
  letterSpacing: "0.18em",
  textTransform: "uppercase" as const,
  fontWeight: 500,
};

export const theme = createTheme({
  palette: {
    mode: "light",
    brand,
    primary: { main: brand.ink, contrastText: brand.ivory },
    secondary: { main: brand.cognac, contrastText: brand.paper },
    success: { main: brand.success },
    error: { main: brand.error },
    background: { default: brand.ivory, paper: brand.paper },
    text: { primary: brand.ink, secondary: brand.muted },
    divider: brand.stone,
  },
  shape: { borderRadius: 2 },
  typography: {
    fontFamily: fonts.body,
    fontWeightLight: 300,
    fontWeightRegular: 400,
    fontWeightMedium: 500,
    h1: { fontFamily: fonts.heading, fontWeight: 400, lineHeight: 1.03 },
    h2: { fontFamily: fonts.heading, fontWeight: 400, lineHeight: 1.1 },
    h3: { fontFamily: fonts.heading, fontWeight: 400, lineHeight: 1.15 },
    h4: { fontFamily: fonts.heading, fontWeight: 400, lineHeight: 1.2 },
    h5: { fontFamily: fonts.heading, fontWeight: 400, lineHeight: 1.25 },
    h6: { fontFamily: fonts.heading, fontWeight: 400, lineHeight: 1.3 },
    display: { fontFamily: fonts.heading, fontWeight: 400 },
    eyebrow: { ...eyebrow, fontSize: 11, lineHeight: 1.4 },
    eyebrowSm: { ...eyebrow, fontSize: 10, lineHeight: 1.4 },
    body1: { fontSize: 15, lineHeight: 1.7 },
    body2: { fontSize: 14, lineHeight: 1.65 },
    button: {
      ...eyebrow,
      fontSize: 11,
    },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: brand.ivory,
          color: brand.ink,
          WebkitFontSmoothing: "antialiased",
          MozOsxFontSmoothing: "grayscale",
          overflowX: "hidden",
        },
        "::selection": { backgroundColor: brand.stone, color: brand.ink },
        "a": { color: "inherit", textDecoration: "none" },
        ":focus-visible": {
          outline: `2px solid ${brand.cognac}`,
          outlineOffset: 2,
        },
        // Asked for less motion: every transition and animation settles at once
        // (card zoom and crossfade, drawers, skeleton shimmer, the bag's beat).
        "@media (prefers-reduced-motion: reduce)": {
          "*, *::before, *::after": {
            animationDuration: "0.01ms !important",
            animationIterationCount: "1 !important",
            transitionDuration: "0.01ms !important",
            scrollBehavior: "auto !important",
          },
        },
      },
    },
    // A <button> does not inherit the page font; every button here is Jost.
    MuiButtonBase: {
      defaultProps: { disableRipple: true },
      styleOverrides: { root: { fontFamily: fonts.body } },
    },
    MuiInputBase: { styleOverrides: { root: { fontFamily: fonts.body } } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 0,
          minHeight: 48,
          paddingInline: 28,
          transition: `background-color .4s ${easeCss}, color .4s ${easeCss}, border-color .4s ${easeCss}`,
        },
        sizeSmall: { minHeight: 40, paddingInline: 18, fontSize: 10 },
        containedPrimary: {
          backgroundColor: brand.ink,
          color: brand.ivory,
          "&:hover": { backgroundColor: brand.cognac },
        },
        outlinedPrimary: {
          borderColor: brand.ink,
          color: brand.ink,
          "&:hover": {
            backgroundColor: brand.ink,
            color: brand.ivory,
            borderColor: brand.ink,
          },
        },
        text: {
          paddingInline: 0,
          minWidth: 0,
          minHeight: 0,
          "&:hover": { backgroundColor: "transparent", color: brand.cognac },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: 0,
          color: brand.ink,
          padding: 10,
          "&:hover": { backgroundColor: "transparent", color: brand.cognac },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 0,
          backgroundColor: brand.paper,
          fontSize: 14,
          "& .MuiOutlinedInput-notchedOutline": { borderColor: brand.stone },
          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: brand.muted,
          },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
            borderColor: brand.ink,
            borderWidth: 1,
          },
        },
        input: { paddingBlock: 14, paddingInline: 16 },
        multiline: { padding: "14px 16px" },
        inputMultiline: { padding: 0 },
      },
    },
    MuiFormHelperText: {
      styleOverrides: { root: { marginInline: 0, fontSize: 12 } },
    },
    MuiCheckbox: {
      defaultProps: { size: "small" },
      styleOverrides: {
        root: {
          color: brand.muted,
          padding: 6,
          "&.Mui-checked": { color: brand.ink },
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: { backgroundColor: brand.ivory, borderRadius: 0 },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: { backgroundColor: brand.ivory, borderRadius: 0 },
      },
    },
    MuiBackdrop: {
      styleOverrides: {
        root: { backgroundColor: "rgba(20, 17, 15, 0.45)" },
        invisible: { backgroundColor: "transparent" },
      },
    },
    MuiAccordion: {
      defaultProps: { disableGutters: true, elevation: 0, square: true },
      styleOverrides: {
        root: {
          backgroundColor: "transparent",
          borderBottom: `1px solid ${brand.stone}`,
          "&::before": { display: "none" },
        },
      },
    },
    MuiAccordionSummary: {
      styleOverrides: {
        root: { paddingInline: 0, minHeight: 56 },
        content: { marginBlock: 16 },
      },
    },
    MuiAccordionDetails: {
      styleOverrides: { root: { paddingInline: 0, paddingTop: 0 } },
    },
    MuiSnackbarContent: {
      styleOverrides: {
        root: {
          backgroundColor: brand.ink,
          color: brand.ivory,
          borderRadius: 0,
          fontSize: 14,
          minWidth: 320,
        },
      },
    },
    MuiSkeleton: {
      defaultProps: { animation: "wave" },
      styleOverrides: {
        root: { backgroundColor: "rgba(221, 213, 202, 0.55)", borderRadius: 0 },
      },
    },
  },
});
