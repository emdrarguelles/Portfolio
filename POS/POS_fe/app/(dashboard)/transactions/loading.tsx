// Shown while a Transactions tab loads (server). The title and tabs come
// from layout.tsx and stay on screen; only the table area is a placeholder.
export default function Loading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading transactions"
      style={{
        height: 360,
        borderRadius: "var(--radius)",
        background: "rgba(124, 120, 119, 0.15)",
      }}
    />
  );
}
