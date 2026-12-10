"use client";
import { useState, useActionState, startTransition, useEffect } from "react";
import { createPortal } from "react-dom";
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
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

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
    <div className="biz-panel">

      {/* "+ Add branch" portalled into the back bar right slot on mobile */}
      {mounted && (() => {
        const slot = document.getElementById("st-back-bar-right");
        return slot ? createPortal(
          <button className="st-back-bar-action" type="button" onClick={() => setShowAddBranch(true)}>+ Add branch</button>,
          slot
        ) : null;
      })()}

      {/* Desktop-only add button */}
      <div className="biz-panel-header">
        <button type="button" className="svc-add-btn" onClick={() => setShowAddBranch(true)}>
          + Add branch
        </button>
      </div>

      {/* ── Branch tabs ── */}
      {branches.length > 0 && (
        <div className="biz-branch-tabs">
          {branches.map((b) => (
            <button
              key={b.id}
              type="button"
              className={`biz-branch-tab${b.id === activeBranchId ? " biz-branch-tab--active" : ""}`}
              onClick={() => setActiveBranchId(b.id)}
            >
              <span className="biz-branch-tab-name">{b.name}</span>
              {!b.active && <span className="biz-branch-tab-status">Inactive</span>}
            </button>
          ))}
        </div>
      )}

      {branch && (
        <>
          {/* ── Branch details card ── */}
          <div className="biz-card">
            <div className="biz-card-head">
              <span className="biz-card-title">Branch details</span>
              {editingBranchId !== branch.id && (
                <button
                  type="button"
                  className="biz-edit-btn"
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
              <div className="biz-edit-form">
                <div className="fr-row">
                  <div className="fr-field">
                    <label className="fr-label" htmlFor="edit-name">Branch name</label>
                    <input id="edit-name" className="fr-control" value={editName} onChange={(e) => setEditName(e.target.value)} />
                  </div>
                  <div className="fr-field">
                    <label className="fr-label" htmlFor="edit-phone">Phone</label>
                    <input id="edit-phone" className="fr-control" type="tel" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
                  </div>
                </div>
                <div className="fr-row fr-row--single">
                  <div className="fr-field">
                    <label className="fr-label" htmlFor="edit-address">Address / location</label>
                    <input id="edit-address" className="fr-control" value={editAddress} onChange={(e) => setEditAddress(e.target.value)} />
                  </div>
                </div>
                {branchEditState.error && <p className="biz-err">{branchEditState.error}</p>}
                <div className="biz-form-actions">
                  <button type="button" className="fr-btn fr-btn--primary" disabled={branchEditPending || !editName.trim()} onClick={submitBranchEdit}>
                    {branchEditPending ? "Saving…" : "Save"}
                  </button>
                  <button type="button" className="fr-btn" onClick={() => setEditingBranchId(null)}>Cancel</button>
                </div>
              </div>
            ) : (
              <div className="biz-detail-rows">
                <div className="biz-detail-row">
                  <span className="biz-detail-label">Name</span>
                  <span className="biz-detail-value">{branch.name}</span>
                </div>
                <div className="biz-detail-row">
                  <span className="biz-detail-label">Phone</span>
                  <span className="biz-detail-value">{branch.phone || "—"}</span>
                </div>
                <div className="biz-detail-row biz-detail-row--last">
                  <span className="biz-detail-label">Address</span>
                  <span className="biz-detail-value">{branch.address || "—"}</span>
                </div>
              </div>
            )}
          </div>

          {/* ── Business hours card ── */}
          <div className="biz-card">
            <div className="biz-card-head">
              <span className="biz-card-title">Business hours</span>
            </div>

            {/* Time picker cards */}
            <div className="biz-time-row">
              <label className="biz-time-card" htmlFor="open-time">
                <span className="biz-time-label">Opening time</span>
                <div className="biz-time-display">
                  <input
                    id="open-time"
                    type="time"
                    className="biz-time-input"
                    value={openTime}
                    onChange={(e) => setOpenTime(e.target.value)}
                  />
                  <svg className="biz-clock-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>
                  </svg>
                </div>
              </label>
              <label className="biz-time-card" htmlFor="close-time">
                <span className="biz-time-label">Closing time</span>
                <div className="biz-time-display">
                  <input
                    id="close-time"
                    type="time"
                    className="biz-time-input"
                    value={closeTime}
                    onChange={(e) => setCloseTime(e.target.value)}
                  />
                  <svg className="biz-clock-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>
                  </svg>
                </div>
              </label>
            </div>

            {/* Closed days */}
            <div className="biz-days-wrap">
              <span className="biz-days-label">Closed on</span>
              <div className="biz-days-row">
                {DAYS.map((d, i) => (
                  <button
                    key={d}
                    type="button"
                    className={`biz-day-pill${closedDays.includes(i) ? " biz-day-pill--closed" : ""}`}
                    aria-pressed={closedDays.includes(i)}
                    onClick={() => toggleDay(i)}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ── Minimum wait card ── */}
          <div className="biz-card">
            <div className="biz-card-head">
              <span className="biz-card-title">Minimum waiting time</span>
            </div>
            <div className="biz-minwait">
              <div className="biz-minwait-stepper">
                <button
                  type="button"
                  className="biz-minwait-step"
                  onClick={() => setMinWait(w => Math.max(1, w - 1))}
                  aria-label="Decrease"
                >−</button>
                <span className="biz-minwait-val">{minWait} <span className="biz-minwait-unit">min</span></span>
                <button
                  type="button"
                  className="biz-minwait-step"
                  onClick={() => setMinWait(w => Math.min(120, w + 1))}
                  aria-label="Increase"
                >+</button>
              </div>
              <span className="biz-minwait-per">Per customer</span>
            </div>
            <p className="biz-minwait-hint">Used to estimate waiting time shown on the Customer App</p>
          </div>

          {/* Feedback */}
          {hoursState.error && <p className="biz-err">{hoursState.error}</p>}
          {hoursState.success && <p className="biz-ok">{hoursState.success}</p>}

          {/* Save + Deactivate */}
          <div className="biz-footer-actions">
            <button type="button" className="fr-btn fr-btn--primary biz-save-btn" disabled={hoursPending} onClick={submitHours}>
              {hoursPending ? "Saving…" : "Save changes"}
            </button>

            {branch.active && (
              confirmDeactivate === branch.id ? (
                <div className="biz-confirm-row">
                  <span className="biz-confirm-label">Deactivate this branch?</span>
                  <button type="button" className="fr-btn" style={{ background: "#dc2626", color: "#fff", borderColor: "#dc2626" }} disabled={deactivatePending} onClick={() => submitDeactivate(branch.id)}>
                    {deactivatePending ? "…" : "Confirm"}
                  </button>
                  <button type="button" className="fr-btn" onClick={() => setConfirmDeactivate(null)}>Cancel</button>
                  {deactivateState.error && <span className="biz-err">{deactivateState.error}</span>}
                </div>
              ) : (
                <button type="button" className="fr-btn biz-deactivate-btn" onClick={() => setConfirmDeactivate(branch.id)}>
                  Deactivate branch
                </button>
              )
            )}
          </div>
        </>
      )}

      {/* ── Add branch sheet ── */}
      {showAddBranch && (
        <>
          <div className="pc-dialog-backdrop" onClick={() => setShowAddBranch(false)} />
          <div className="pc-dialog-sheet" role="dialog" aria-modal="true" aria-label="Add branch">
            <div className="pc-dialog-handle" />
            <h2 className="pc-dialog-title">Add branch</h2>
            <div className="fr-inline-form">
              <div className="fr-row">
                <div className="fr-field">
                  <label className="fr-label" htmlFor="new-name">Branch name *</label>
                  <input id="new-name" className="fr-control" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Al Karama" />
                </div>
                <div className="fr-field">
                  <label className="fr-label" htmlFor="new-phone">Phone</label>
                  <input id="new-phone" className="fr-control" type="tel" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} />
                </div>
              </div>
              <div className="fr-row fr-row--single">
                <div className="fr-field">
                  <label className="fr-label" htmlFor="new-address">Address / location</label>
                  <input id="new-address" className="fr-control" value={newAddress} onChange={(e) => setNewAddress(e.target.value)} />
                </div>
              </div>
              {branchAddState.error && <p className="biz-err">{branchAddState.error}</p>}
            </div>
            <div className="pc-dialog-actions">
              <button type="button" className="pc-dialog-btn-cancel" onClick={() => setShowAddBranch(false)}>Cancel</button>
              <button type="button" className="pc-dialog-btn-confirm" disabled={branchAddPending || !newName.trim()} onClick={submitAddBranch}>
                {branchAddPending ? "Adding…" : "Add branch"}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
