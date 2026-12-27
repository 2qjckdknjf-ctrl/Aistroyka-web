"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Button, Skeleton } from "@/components/ui";
import { DashboardGlassCard } from "@/components/dashboard/DashboardGlassCard";
import {
  deliveryQuantitiesBalance,
  splitLines,
} from "@/lib/domain/acceptance-records/acceptance-records.form";
import { frontsAwaitingCrewReturn } from "@/lib/domain/acceptance-records/acceptance-records.logic";
import type {
  AcceptanceRecord,
  AcceptanceRecordKind,
  CrewReturnConfirmationPayload,
  FrontLossPayload,
  PartialDeliveryPayload,
  ZoneHandoverPayload,
} from "@/lib/domain/acceptance-records/acceptance-records.types";

const FIELD =
  "rounded border border-aistroyka-border-subtle bg-aistroyka-surface px-3 py-2 text-aistroyka-text-primary";

async function fetchRecords(projectId: string): Promise<AcceptanceRecord[]> {
  const res = await fetch(`/api/v1/projects/${projectId}/acceptance-records`, { credentials: "include" });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    const code = typeof (json as { error?: string }).error === "string" ? (json as { error: string }).error : "load_failed";
    throw new Error(code);
  }
  const json = await res.json();
  return json.data ?? [];
}

function useCreateRecord(projectId: string, onDone: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { kind: AcceptanceRecordKind; payload: Record<string, unknown> }) => {
      const res = await fetch(`/api/v1/projects/${projectId}/acceptance-records`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(typeof j.error === "string" ? j.error : "create_failed");
      }
      return res.json();
    },
    onSuccess: () => {
      onDone();
      qc.invalidateQueries({ queryKey: ["acceptance-records", projectId] });
    },
  });
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-aistroyka-text-secondary">{label}</span>
      {children}
    </label>
  );
}

function FormStatus({ error, saved }: { error: string | null; saved: boolean }) {
  const t = useTranslations("dashboardDetail");
  if (error) {
    return (
      <p className="text-sm text-aistroyka-danger" role="alert">
        {t("acceptanceSaveError")}: {error}
      </p>
    );
  }
  if (saved) {
    return (
      <p className="text-sm text-aistroyka-success" role="status">
        {t("acceptanceSaved")}
      </p>
    );
  }
  return null;
}

function FrontLossForm({ projectId }: { projectId: string }) {
  const t = useTranslations("dashboardDetail");
  const [front, setFront] = useState("");
  const [reason, setReason] = useState("");
  const [ref, setRef] = useState("");
  const [redistribution, setRedistribution] = useState("");
  const [effective, setEffective] = useState("");
  const m = useCreateRecord(projectId, () => {
    setFront("");
    setReason("");
    setRef("");
    setRedistribution("");
    setEffective("");
  });
  const valid = front.trim() && reason.trim() && redistribution.trim();
  return (
    <DashboardGlassCard className="p-4 space-y-3">
      <h3 className="font-semibold text-aistroyka-text-primary">{t("acceptanceFrontLossTitle")}</h3>
      <p className="text-aistroyka-caption text-aistroyka-text-secondary">{t("acceptanceFrontLossHint")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("acceptanceFrontLabel")}>
          <input className={FIELD} value={front} onChange={(e) => setFront(e.target.value)} />
        </Field>
        <Field label={t("acceptanceCustomerRef")}>
          <input className={FIELD} value={ref} onChange={(e) => setRef(e.target.value)} />
        </Field>
        <Field label={t("acceptanceEffectiveDate")}>
          <input type="date" className={FIELD} value={effective} onChange={(e) => setEffective(e.target.value)} />
        </Field>
      </div>
      <Field label={t("acceptanceFrontReason")}>
        <textarea className={`${FIELD} min-h-[72px]`} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <Field label={t("acceptanceRedistribution")}>
        <textarea
          className={`${FIELD} min-h-[72px]`}
          value={redistribution}
          onChange={(e) => setRedistribution(e.target.value)}
        />
      </Field>
      <FormStatus error={m.isError ? m.error.message : null} saved={m.isSuccess} />
      <Button
        type="button"
        disabled={!valid || m.isPending}
        onClick={() =>
          m.mutate({
            kind: "front_loss",
            payload: {
              front_label: front,
              reason,
              customer_change_ref: ref,
              redistribution_note: redistribution,
              effective_date: effective,
            },
          })
        }
      >
        {t("acceptanceSave")}
      </Button>
    </DashboardGlassCard>
  );
}

function CrewReturnForm({ projectId, records }: { projectId: string; records: AcceptanceRecord[] }) {
  const t = useTranslations("dashboardDetail");
  const open = new Set(frontsAwaitingCrewReturn(records));
  const openFronts = records.filter((r) => r.kind === "front_loss" && open.has(r.id));
  const [frontId, setFrontId] = useState("");
  const [crew, setCrew] = useState("");
  const [returnedOn, setReturnedOn] = useState("");
  const [note, setNote] = useState("");
  const m = useCreateRecord(projectId, () => {
    setFrontId("");
    setCrew("");
    setReturnedOn("");
    setNote("");
  });
  const valid = frontId && crew.trim() && returnedOn;
  return (
    <DashboardGlassCard className="p-4 space-y-3">
      <h3 className="font-semibold text-aistroyka-text-primary">{t("acceptanceCrewReturnTitle")}</h3>
      <p className="text-aistroyka-caption text-aistroyka-text-secondary">{t("acceptanceCrewReturnHint")}</p>
      {openFronts.length === 0 ? (
        <p className="text-sm text-aistroyka-text-secondary">{t("acceptanceNoOpenFronts")}</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("acceptanceSelectFront")}>
              <select className={FIELD} value={frontId} onChange={(e) => setFrontId(e.target.value)}>
                <option value="" />
                {openFronts.map((r) => (
                  <option key={r.id} value={r.id}>
                    {(r.payload as FrontLossPayload).front_label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("acceptanceCrewLabel")}>
              <input className={FIELD} value={crew} onChange={(e) => setCrew(e.target.value)} />
            </Field>
            <Field label={t("acceptanceReturnedOn")}>
              <input type="date" className={FIELD} value={returnedOn} onChange={(e) => setReturnedOn(e.target.value)} />
            </Field>
            <Field label={t("acceptanceNote")}>
              <input className={FIELD} value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
          </div>
          <FormStatus error={m.isError ? m.error.message : null} saved={m.isSuccess} />
          <Button
            type="button"
            disabled={!valid || m.isPending}
            onClick={() =>
              m.mutate({
                kind: "crew_return_confirmation",
                payload: { front_loss_id: frontId, crew_label: crew, returned_on: returnedOn, note },
              })
            }
          >
            {t("acceptanceConfirmCrewReturn")}
          </Button>
        </>
      )}
    </DashboardGlassCard>
  );
}

function PartialDeliveryForm({ projectId }: { projectId: string }) {
  const t = useTranslations("dashboardDetail");
  const [material, setMaterial] = useState("");
  const [unit, setUnit] = useState("");
  const [ordered, setOrdered] = useState("");
  const [usable, setUsable] = useState("");
  const [missing, setMissing] = useState("0");
  const [quarantine, setQuarantine] = useState("0");
  const [damage, setDamage] = useState("");
  const m = useCreateRecord(projectId, () => {
    setMaterial("");
    setUnit("");
    setOrdered("");
    setUsable("");
    setMissing("0");
    setQuarantine("0");
    setDamage("");
  });
  const balanced = deliveryQuantitiesBalance({ ordered, usable, missing, quarantine });
  const needsDamage = Number(quarantine) > 0 && !damage.trim();
  const valid = material.trim() && unit.trim() && balanced && !needsDamage;
  return (
    <DashboardGlassCard className="p-4 space-y-3">
      <h3 className="font-semibold text-aistroyka-text-primary">{t("acceptanceDeliveryTitle")}</h3>
      <p className="text-aistroyka-caption text-aistroyka-text-secondary">{t("acceptanceDeliveryHint")}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t("acceptanceMaterial")}>
          <input className={FIELD} value={material} onChange={(e) => setMaterial(e.target.value)} />
        </Field>
        <Field label={t("acceptanceUnit")}>
          <input className={FIELD} value={unit} onChange={(e) => setUnit(e.target.value)} />
        </Field>
        <Field label={t("acceptanceOrdered")}>
          <input type="number" min="0" step="any" className={FIELD} value={ordered} onChange={(e) => setOrdered(e.target.value)} />
        </Field>
        <Field label={t("acceptanceUsable")}>
          <input type="number" min="0" step="any" className={FIELD} value={usable} onChange={(e) => setUsable(e.target.value)} />
        </Field>
        <Field label={t("acceptanceMissing")}>
          <input type="number" min="0" step="any" className={FIELD} value={missing} onChange={(e) => setMissing(e.target.value)} />
        </Field>
        <Field label={t("acceptanceQuarantine")}>
          <input type="number" min="0" step="any" className={FIELD} value={quarantine} onChange={(e) => setQuarantine(e.target.value)} />
        </Field>
      </div>
      <Field label={t("acceptanceDamageNote")}>
        <textarea className={`${FIELD} min-h-[60px]`} value={damage} onChange={(e) => setDamage(e.target.value)} />
      </Field>
      <p className="text-aistroyka-caption text-aistroyka-text-secondary">{t("acceptanceQuarantineNotIssued")}</p>
      {ordered && !balanced ? (
        <p className="text-sm text-aistroyka-danger" role="alert">
          {t("acceptanceSumMismatch")}
        </p>
      ) : null}
      <FormStatus error={m.isError ? m.error.message : null} saved={m.isSuccess} />
      <Button
        type="button"
        disabled={!valid || m.isPending}
        onClick={() =>
          m.mutate({
            kind: "partial_delivery",
            payload: {
              material_label: material,
              unit,
              ordered_qty: Number(ordered),
              usable_qty: Number(usable),
              missing_qty: Number(missing),
              quarantine_qty: Number(quarantine),
              damage_note: damage,
            },
          })
        }
      >
        {t("acceptanceSave")}
      </Button>
    </DashboardGlassCard>
  );
}

function ZoneHandoverForm({ projectId }: { projectId: string }) {
  const t = useTranslations("dashboardDetail");
  const [zone, setZone] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [before, setBefore] = useState("");
  const [after, setAfter] = useState("");
  const [exceptions, setExceptions] = useState("");
  const [participants, setParticipants] = useState("");
  const m = useCreateRecord(projectId, () => {
    setZone("");
    setFrom("");
    setTo("");
    setBefore("");
    setAfter("");
    setExceptions("");
    setParticipants("");
  });
  const valid =
    zone.trim() && from.trim() && to.trim() && before.trim() && after.trim() && splitLines(participants).length >= 2;
  return (
    <DashboardGlassCard className="p-4 space-y-3">
      <h3 className="font-semibold text-aistroyka-text-primary">{t("acceptanceHandoverTitle")}</h3>
      <p className="text-aistroyka-caption text-aistroyka-text-secondary">{t("acceptanceHandoverHint")}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t("acceptanceZone")}>
          <input className={FIELD} value={zone} onChange={(e) => setZone(e.target.value)} />
        </Field>
        <Field label={t("acceptanceFromTrade")}>
          <input className={FIELD} value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label={t("acceptanceToTrade")}>
          <input className={FIELD} value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("acceptanceStateBefore")}>
          <textarea className={`${FIELD} min-h-[72px]`} value={before} onChange={(e) => setBefore(e.target.value)} />
        </Field>
        <Field label={t("acceptanceStateAfter")}>
          <textarea className={`${FIELD} min-h-[72px]`} value={after} onChange={(e) => setAfter(e.target.value)} />
        </Field>
        <Field label={t("acceptanceExceptions")}>
          <textarea className={`${FIELD} min-h-[72px]`} value={exceptions} onChange={(e) => setExceptions(e.target.value)} />
        </Field>
        <Field label={t("acceptanceParticipants")}>
          <textarea className={`${FIELD} min-h-[72px]`} value={participants} onChange={(e) => setParticipants(e.target.value)} />
        </Field>
      </div>
      <p className="text-aistroyka-caption text-aistroyka-text-secondary">{t("acceptanceNoBlame")}</p>
      <FormStatus error={m.isError ? m.error.message : null} saved={m.isSuccess} />
      <Button
        type="button"
        disabled={!valid || m.isPending}
        onClick={() =>
          m.mutate({
            kind: "zone_handover",
            payload: {
              zone_label: zone,
              from_trade: from,
              to_trade: to,
              state_before: before,
              state_after: after,
              known_exceptions: splitLines(exceptions),
              participants: splitLines(participants),
            },
          })
        }
      >
        {t("acceptanceSave")}
      </Button>
    </DashboardGlassCard>
  );
}

function RecordSummary({ record, tDetail }: { record: AcceptanceRecord; tDetail: (k: string) => string }) {
  switch (record.kind) {
    case "front_loss": {
      const p = record.payload as FrontLossPayload;
      return (
        <>
          <strong>{tDetail("acceptanceFrontLossTitle")}:</strong> {p.front_label} — {p.reason}
          <div className="text-aistroyka-text-secondary">
            {tDetail("acceptanceRedistribution")}: {p.redistribution_note}
          </div>
        </>
      );
    }
    case "crew_return_confirmation": {
      const p = record.payload as CrewReturnConfirmationPayload;
      return (
        <>
          <strong>{tDetail("acceptanceCrewReturnTitle")}:</strong> {p.crew_label} ({p.returned_on})
        </>
      );
    }
    case "partial_delivery": {
      const p = record.payload as PartialDeliveryPayload;
      return (
        <>
          <strong>{tDetail("acceptanceDeliveryTitle")}:</strong> {p.material_label} —{" "}
          {tDetail("acceptanceUsable")} {p.usable_qty} / {tDetail("acceptanceMissing")} {p.missing_qty} /{" "}
          {tDetail("acceptanceQuarantine")} {p.quarantine_qty} {p.unit}
          <div className="text-aistroyka-text-secondary">
            {tDetail("acceptanceIssuable")}: {p.issuable_qty} {p.unit}
          </div>
        </>
      );
    }
    case "zone_handover": {
      const p = record.payload as ZoneHandoverPayload;
      return (
        <>
          <strong>{tDetail("acceptanceHandoverTitle")}:</strong> {p.zone_label} ({p.from_trade} → {p.to_trade})
          <div className="text-aistroyka-text-secondary">
            {p.participants.join(", ")}
            {p.known_exceptions.length > 0 ? ` · ${tDetail("acceptanceExceptions")}: ${p.known_exceptions.length}` : ""}
          </div>
        </>
      );
    }
    default: {
      const _never: never = record.kind;
      return <>{String(_never)}</>;
    }
  }
}

export function AcceptanceRecordsPanel({ projectId }: { projectId: string }) {
  const t = useTranslations("dashboardDetail");
  const q = useQuery({
    queryKey: ["acceptance-records", projectId],
    queryFn: () => fetchRecords(projectId),
    enabled: !!projectId,
  });

  if (q.isPending) return <Skeleton className="h-48" />;
  if (q.isError) {
    const schemaUnavailable = q.error instanceof Error && q.error.message === "SCHEMA_UNAVAILABLE";
    return (
      <p className="p-4 text-aistroyka-text-secondary" role="alert">
        {schemaUnavailable ? t("acceptanceSchemaUnavailable") : t("acceptanceLoadError")}
      </p>
    );
  }
  const records = q.data ?? [];

  return (
    <section className="space-y-4 p-4" aria-labelledby="acceptance-records-heading">
      <h2 id="acceptance-records-heading" className="text-aistroyka-subheadline font-semibold text-aistroyka-text-primary">
        {t("acceptanceTitle")}
      </h2>
      <p className="max-w-2xl text-aistroyka-caption text-aistroyka-text-secondary">{t("acceptanceIntro")}</p>
      <FrontLossForm projectId={projectId} />
      <CrewReturnForm projectId={projectId} records={records} />
      <PartialDeliveryForm projectId={projectId} />
      <ZoneHandoverForm projectId={projectId} />
      <div className="space-y-2">
        {records.length === 0 ? (
          <p className="text-sm text-aistroyka-text-secondary">{t("acceptanceEmpty")}</p>
        ) : (
          <ul className="space-y-2">
            {records.map((r) => (
              <li key={r.id} className="rounded border border-aistroyka-border-subtle p-3 text-sm">
                <RecordSummary record={r} tDetail={(k) => t(k)} />
                <div className="text-aistroyka-caption text-aistroyka-text-secondary">
                  {new Date(r.created_at).toLocaleString()}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
