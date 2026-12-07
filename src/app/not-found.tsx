import Link from "next/link";

export default function NotFound() {
  return (
    <main style={{ padding: "4rem 2rem", textAlign: "center" }}>
      <h1 style={{ fontSize: "3rem", marginBottom: "1rem" }}>404</h1>
      <p style={{ fontSize: "1.25rem", marginBottom: "2rem", color: "#666" }}>Page not found</p>
      <Link href="/" style={{ color: "#1976d2", textDecoration: "none" }}>
        Return home
      </Link>
    </main>
  );
}
