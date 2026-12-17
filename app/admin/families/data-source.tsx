"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { syncFromSource } from "./sis-actions";

export type LastSync = { at: string; by: string; text: string; error: string } | null;

/** Where this school's families come from, the last sync and "Sync now". */
export function DataSourceCard({ source, demo, last }: { source: string; demo: boolean; last: LastSync }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);
  const run = async () => {
    setBusy(true); setMsg(null);
    const r = await syncFromSource();
    setMsg(r.error ? { text: r.error, err: true } : { text: r.ok ?? "" });
    setBusy(false); router.refresh();
  };
  const when = last ? new Date(last.at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : "";
  return (
    <div className="adm-card">
      <h2 className="adm-h2">School data{demo && <span className="pill pill--muted">Demo</span>}</h2>
      <p className="lead">
        Families, children, grades and homeroom teachers come from: <strong>{source}</strong>.
        {demo && " Every person here is made up; nothing is real."} Syncing adds and updates them; it never deletes anyone.
      </p>
      {msg && <p className={`adm-msg ${msg.err ? "adm-msg--err" : "adm-msg--ok"}`} role="status">{msg.text}</p>}
      {last && !msg && (
        <p className="note">
          Last sync {when}{last.by ? ` by ${last.by}` : ""}: {last.error ? `failed (${last.error})` : last.text}
        </p>
      )}
      <p><button type="button" className="btn btn--primary" onClick={run} disabled={busy}>{busy ? "Syncing…" : "Sync now"}</button></p>
    </div>
  );
}
