// Hope Atlas colour tokens. Change a value here and it updates everywhere it's used.
export const theme = {
  gold: "#F2B544",        // sun, progress, icons (graphics only, never small text on light)
  goldSoft: "#FBE7B5",
  mountain: "#5C82A6",    // large shapes/icons only
  slate: "#2F5675",       // small text/links on light backgrounds
  navy: "#1C2B48",        // main text, outlines, dark cards
  navyLight: "#24406A",
  muted: "#3C4C66",       // secondary text
  white: "#FFFFFF",
  skyTop: "#D6E6F4",
  skyMid: "#E8EFF2",
  skyBottom: "#FAF0D6",
  track: "#DCE6F0",
  paleBlue: "#E6EEF6",
};

export const skyGradient =
  "linear-gradient(180deg, #D6E6F4 0%, #E8EFF2 38%, #FAF0D6 100%)";

export const fonts = {
  heading: "var(--font-fraunces), serif",
  body: "var(--font-work-sans), -apple-system, sans-serif",
};

export const card = {
  display: "flex",
  alignItems: "center",
  gap: "14px",
  background: "#FFFFFF",
  borderRadius: "20px",
  padding: "14px 16px",
  border: "1.5px solid #1C2B48",
  textDecoration: "none",
  color: "#1C2B48",
};
