import Typography from "@mui/material/Typography";

export default function Logo() {
  return (
    <Typography
      variant="h1"
      component="div"
      sx={{
        fontSize: "1.75rem",
        fontWeight: 700,
        letterSpacing: "-0.02em",
        color: "primary.main",
      }}
    >
      Rose
    </Typography>
  );
}
