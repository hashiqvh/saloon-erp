"use client";
import { useState, useActionState, startTransition, useEffect } from "react";
import type { operate } from "@/app/operations-actions";

type Op = typeof operate;

interface Branch {
  id: string; name: string; address: string; phone: string;
  active: boolean; minWaitMinutes: number;
}
interface SalonHours {
  id: string; branchId: string; openMinute: number;
  closeMinute: number; closedWeekdays: number[];
}

function minToTime(m: number) {
  const h = Math.floor(m / 60).toString().padStart(2, "0");
  const min = (m % 60).toString().padStart(2, "0");
  return `${h}:${min}`;
}
function timeToMin(t: string) {
  const [h, m] = t.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function BusinessSettingsPanel({
  tenantId,
  branches,
  hours,
  operate,
  defaultBranchId,
}: {
  tenantId: string;
  branches: Branch[];
  hours: SalonHours[];
  operate: Op;
  defaultBranchId: string;
}) {
  const [activeBranchId, setActiveBranchId] = useState(defaultBranchId);
  const [showAddBranch, setShowAddBranch] = useState(false);
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState<string | null>(null);

  const branch = branches.find((b) => b.id === activeBranchId) ?? branches[0];
  const branchHours = hours.find((h) => h.branchId === activeBranchId);

  // ── Form state ────────────────────────────────────────────────────────────
  const [openTime, setOpenTime] = useState(minToTime(branchHours?.openMinute ?? 540));
  const [closeTime, setCloseTime] = useState(minToTime(branchHours?.closeMinute ?? 1260));
  const [closedDays, setClosedDays] = useState<number[]>(branchHours?.closedWeekdays ?? []);
  const [minWait, setMinWait] = useState(branch?.minWaitMinutes ?? 3);

  // Reset form when branch changes
  useEffect(() => {
    const h = hours.find((h) => h.branchId === activeBranchId);
    const br = branches.find((b) => b.id === activeBranchId);
    setOpenTime(minToTime(h?.openMinute ?? 540));
    setCloseTime(minToTime(h?.closeMinute ?? 1260));
    setClosedDays(h?.closedWeekdays ?? []);
    setMinWait(br?.minWaitMinutes ?? 3);
    setEditingBranchId(null);
    setConfirmDeactivate(null);
  }, [activeBranchId, hours, branches]);

  // Edit branch details form state
  const [editName, setEditName] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editPhone, setEditPhone] = useState("");

  // Add branch form state
  const [newName, setNewName] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [newPhone, setNewPhone] = useState("");

  const [hoursState, hoursAction, hoursPending] = useActionState(
    async (_: { success?: string; error?: string }, f: FormData) => operate(_, f),
    {},
  );
  const [branchEditState, branchEditAction, branchEditPending] = useActionState(
    async (_: { success?: string; error?: string }, f: FormData) => operate(_, f),
    {},
  );
  const [branchAddState, branchAddAction, branchAddPending] = useActionState(
    async (_: { success?: string; error?: string }, f: FormData) => operate(_, f),
    {},
  );
  const [deactivateState, deactivateAction, deactivatePending] = useActionState(
    async (_: { success?: string; error?: string }, f: FormData) => operate(_, f),
    {},
  );

  useEffect(() => {
    if (branchEditState.success) setEditingBranchId(null);
  }, [branchEditState]);

  useEffect(() => {
    if (branchAddState.success) {
      setShowAddBranch(false);
      setNewName(""); setNewAddress(""); setNewPhone("");
    }
  }, [branchAddState]);

  useEffect(() => {
    if (deactivateState.success) setConfirmDeactivate(null);
  }, [deactivateState]);

  function submitHours() {
    const f = new FormData();
    f.set("tenantId", tenantId);
    f.set("op", "hours.save");
    f.set("branchId", activeBranchId);
    f.set("openMinute", String(timeToMin(openTime)));
    f.set("closeMinute", String(timeToMin(closeTime)));
    f.set("closedWeekdays", closedDays.join(","));
    f.set("minWaitMinutes", String(minWait));
    startTransition(() => hoursAction(f));
  }

  function submitBranchEdit() {
    const f = new FormData();
    f.set("tenantId", tenantId);
    f.set("op", "branch.update");
    f.set("branchId", activeBranchId);
    f.set("name", editName);
    f.set("address", editAddress);
    f.set("phone", editPhone);
    startTransition(() => branchEditAction(f));
  }

  function submitAddBranch() {
    const f = new FormData();
    f.set("tenantId", tenantId);
    f.set("op", "branch.create");
    f.set("name", newName);
    f.set("address", newAddress);
    f.set("phone", newPhone);
    startTransition(() => branchAddAction(f));
  }

  function submitDeactivate(branchId: string) {
    const f = new FormData();
    f.set("tenantId", tenantId);
    f.set("op", "branch.deactivate");
    f.set("branchId", branchId);
    startTransition(() => deactivateAction(f));
  }

  function toggleDay(d: number) {
    setClosedDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d],
    );
  }

  return (
    <div>
      <div className="fr-page-head">
        <div>
          <h2 className="fr-page-head-title">Business Settings</h2>
          <p className="fr-page-head-sub">Branch details, operating hours, and minimum wait time</p>
        </div>
        <button
          type="button"
          className="fr-btn fr-btn--primary"
          onClick={() => { setShowAddBranch(true); }}
        >
          + Add branch
        </button>
      </div>

      {/* Branch tabs */}
      {branches.length > 1 && (
        <div className="filter-row" style={{ marginBottom: 20 }}>
          {branches.map((b) => (
            <button
              key={b.id}
              type="button"
              className={b.id === activeBranchId ? "filter-chip active" : "filter-chip"}
              onClick={() => setActiveBranchId(b.id)}
            >
              {b.name}
              {!b.active && <span style={{ opacity: 0.5, marginLeft: 4, fontSize: 11 }}>(inactive)</span>}
            </button>
          ))}
        </div>
      )}

      {branch && (
        <>
          {/* ── Branch details ─────────────────────────────────────────────── */}
          <div className="fr-section">
            <div className="fr-section-head">
              <span className="fr-section-title">Branch details</span>
              {editingBranchId !== branch.id && (
                <button
                  type="button"
                  className="fr-btn"
                  onClick={() => {
                    setEditName(branch.name);
                    setEditAddress(branch.address);
                    setEditPhone(branch.phone);
                    setEditingBranchId(branch.id);
                  }}
                >
                  Edit
                </button>
              )}
            </div>

            {editingBranchId === branch.id ? (
              <div className="fr-inline-form">
                <div className="fr-row">
                  <div className="fr-field">
                    <label className="fr-label" htmlFor="edit-name">Branch name</label>
                    <input
                      id="edit-name"
                      className="fr-control"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                  </div>
                  <div className="fr-field">
                    <label className="fr-label" htmlFor="edit-phone">Phone</label>
                    <input
                      id="edit-phone"
                      className="fr-control"
                      type="tel"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                    />
                  </div>
                </div>
                <div className="fr-row fr-row--single">
                  <div className="fr-field">
                    <label className="fr-label" htmlFor="edit-address">Address / location</label>
                    <input
                      id="edit-address"
                      className="fr-control"
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                    />
                  </div>
                </div>
                {branchEditState.error && (
                  <p style={{ color: "#dc2626", fontSize: 12 }}>{branchEditState.error}</p>
                )}
                {branchEditState.success && (
                  <p style={{ color: "#16834a", fontSize: 12 }}>{branchEditState.success}</p>
                )}
                <div className="fr-inline-form-actions">
                  <button
                    type="button"
                    className="fr-btn fr-btn--primary"
                    disabled={branchEditPending || !editName.trim()}
                    onClick={submitBranchEdit}
                  >
                    {branchEditPending ? "Saving…" : "Save"}
                  </button>
                  <button
                    type="button"
                    className="fr-btn"
                    onClick={() => setEditingBranchId(null)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="fr-row">
                <div className="fr-field">
                  <span className="fr-label">Name</span>
                  <span className="fr-value">{branch.name}</span>
                </div>
                <div className="fr-field">
                  <span className="fr-label">Phone</span>
                  <span className="fr-value">{branch.phone || "—"}</span>
                </div>
                <div className="fr-field">
                  <span className="fr-label">Address</span>
                  <span className="fr-value">{branch.address || "—"}</span>
                </div>
              </div>
            )}
          </div>

          {/* ── Business hours ─────────────────────────────────────────────── */}
          <div className="fr-section">
            <div className="fr-section-head">
              <span className="fr-section-title">Business hours</span>
            </div>
            <div className="fr-row">
              <div className="fr-field">
                <label className="fr-label" htmlFor="open-time">Opening time</label>
                <input
                  id="open-time"
                  type="time"
                  className="fr-control"
                  value={openTime}
                  onChange={(e) => setOpenTime(e.target.value)}
                />
              </div>
              <div className="fr-field">
                <label className="fr-label" htmlFor="close-time">Closing time</label>
                <input
                  id="close-time"
                  type="time"
                  className="fr-control"
                  value={closeTime}
                  onChange={(e) => setCloseTime(e.target.value)}
                />
              </div>
            </div>

            <div className="fr-field" style={{ marginTop: 12 }}>
              <span className="fr-label">Closed on</span>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                {DAYS.map((d, i) => (
                  <button
                    key={d}
                    type="button"
                    className="pc-appearance-pill"
                    aria-pressed={closedDays.includes(i)}
                    onClick={() => toggleDay(i)}
                    style={{
                      padding: "6px 14px",
                      fontSize: 13,
                      background: closedDays.includes(i) ? "var(--brand)" : undefined,
                      color: closedDays.includes(i) ? "var(--on-brand)" : undefined,
                      borderColor: closedDays.includes(i) ? "var(--brand)" : undefined,
                    }}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ── Minimum wait time ──────────────────────────────────────────── */}
          <div className="fr-section">
            <div className="fr-section-head">
              <span className="fr-section-title">Minimum waiting time per person</span>
            </div>
            <div className="fr-row" style={{ maxWidth: 300 }}>
              <div className="fr-field">
                <label className="fr-label" htmlFor="min-wait">Minutes per customer</label>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <input
                    id="min-wait"
                    type="number"
                    className="fr-control"
                    min={1}
                    max={120}
                    value={minWait}
                    onChange={(e) => setMinWait(Number(e.target.value))}
                    style={{ width: 90 }}
                  />
                  <span style={{ fontSize: 13, color: "var(--muted)" }}>min</span>
                </div>
                <span style={{ fontSize: 12, color: "var(--muted)", marginTop: 4, display: "block" }}>
                  Used to estimate waiting time shown on the Customer App
                </span>
              </div>
            </div>
          </div>

          {hoursState.error && (
            <p style={{ color: "#dc2626", fontSize: 12, marginTop: 4 }}>{hoursState.error}</p>
          )}
          {hoursState.success && (
            <p style={{ color: "#16834a", fontSize: 12, marginTop: 4 }}>{hoursState.success}</p>
          )}

          <div style={{ marginTop: 16, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <button
              type="button"
              className="fr-btn fr-btn--primary"
              disabled={hoursPending}
              onClick={submitHours}
            >
              {hoursPending ? "Saving…" : "Save business settings"}
            </button>

            {/* Deactivate branch */}
            {branch.active && (
              confirmDeactivate === branch.id ? (
                <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span style={{ fontSize: 13, color: "var(--muted)" }}>Deactivate this branch?</span>
                  <button
                    type="button"
                    className="fr-btn"
                    style={{ background: "#dc2626", color: "#fff", borderColor: "#dc2626" }}
                    disabled={deactivatePending}
                    onClick={() => submitDeactivate(branch.id)}
                  >
                    {deactivatePending ? "…" : "Confirm"}
                  </button>
                  <button
                    type="button"
                    className="fr-btn"
                    onClick={() => setConfirmDeactivate(null)}
                  >
                    Cancel
                  </button>
                  {deactivateState.error && (
                    <span style={{ fontSize: 12, color: "#dc2626" }}>{deactivateState.error}</span>
                  )}
                </span>
              ) : (
                <button
                  type="button"
                  className="fr-btn"
                  style={{ color: "#dc2626" }}
                  onClick={() => setConfirmDeactivate(branch.id)}
                >
                  Deactivate branch
                </button>
              )
            )}
          </div>
        </>
      )}

      {/* ── Add branch sheet ─────────────────────────────────────────────── */}
      {showAddBranch && (
        <>
          <div
            className="pc-dialog-backdrop"
            onClick={() => setShowAddBranch(false)}
          />
          <div className="pc-dialog-sheet" role="dialog" aria-modal="true" aria-label="Add branch">
            <div className="pc-dialog-handle" />
            <h2 className="pc-dialog-title">Add branch</h2>
            <div className="fr-inline-form">
              <div className="fr-row">
                <div className="fr-field">
                  <label className="fr-label" htmlFor="new-name">Branch name *</label>
                  <input
                    id="new-name"
                    className="fr-control"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Al Karama"
                  />
                </div>
                <div className="fr-field">
                  <label className="fr-label" htmlFor="new-phone">Phone</label>
                  <input
                    id="new-phone"
                    className="fr-control"
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                  />
                </div>
              </div>
              <div className="fr-row fr-row--single">
                <div className="fr-field">
                  <label className="fr-label" htmlFor="new-address">Address / location</label>
                  <input
                    id="new-address"
                    className="fr-control"
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                  />
                </div>
              </div>
              {branchAddState.error && (
                <p style={{ color: "#dc2626", fontSize: 12 }}>{branchAddState.error}</p>
              )}
            </div>
            <div className="pc-dialog-actions">
              <button
                type="button"
                className="pc-dialog-btn-cancel"
                onClick={() => setShowAddBranch(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="pc-dialog-btn-confirm"
                disabled={branchAddPending || !newName.trim()}
                onClick={submitAddBranch}
              >
                {branchAddPending ? "Adding…" : "Add branch"}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
