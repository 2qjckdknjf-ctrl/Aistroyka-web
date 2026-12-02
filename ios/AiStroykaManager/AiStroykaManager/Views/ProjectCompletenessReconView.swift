//
//  ProjectCompletenessReconView.swift
//  AiStroyka Manager
//
//  AIS-RULE-015 + AIS-RECON-017 — thin iOS parity over existing web APIs.
//  Contractor-internal only; never customer/portal finance surfaces.
//

import SwiftUI
import Shared

struct ProjectCompletenessReconView: View {
    let projectId: String
    let projectName: String

    @State private var templates: [TradeCompletenessTemplateDTO] = []
    @State private var selectedTemplateId: String?
    @State private var evaluation: TradeCompletenessEvaluationDTO?
    @State private var evaluationId: String?
    @State private var findings: [ReconciliationFindingDTO] = []
    @State private var isLoading = true
    @State private var isEvaluating = false
    @State private var errorMessage: String?
    @State private var selectedEvidenceKinds: Set<String> = []

    /// Same evidence kinds as web `ProjectTradeCompletenessPanel` (order preserved).
    static let evidenceKinds: [String] = [
        "contract_scope",
        "work_specification",
        "measured_quantity",
        "substrate_prep_record",
        "layer_thickness_record",
        "calibrated_photo",
        "material_datasheet",
        "inspection_checklist",
        "signoff_document",
    ]

    private func evidenceBinding(for kind: String) -> Binding<Bool> {
        Binding(
            get: { selectedEvidenceKinds.contains(kind) },
            set: { isOn in
                if isOn { selectedEvidenceKinds.insert(kind) } else { selectedEvidenceKinds.remove(kind) }
                // Inputs changed: previous verdict no longer reflects selection.
                evaluation = nil
                evaluationId = nil
            }
        )
    }

    var body: some View {
        Group {
            if isLoading && templates.isEmpty && findings.isEmpty && errorMessage == nil {
                LoadingStateView(message: NSLocalizedString("mgr_completeness_loading", comment: ""))
            } else if let err = errorMessage, templates.isEmpty && findings.isEmpty {
                ErrorStateView(message: err, retry: { load() })
            } else {
                content
            }
        }
        .aistroykaPageBackground(ManagerSemanticColors.pageBackground)
        .navigationTitle(NSLocalizedString("mgr_completeness_recon_title", comment: ""))
        .accessibilityIdentifier("pilot_manager_completeness_recon")
        .refreshable { await loadAsync() }
        .onAppear { loadIfNeeded() }
    }

    private var content: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: ManagerV43.space4) {
                Text(projectName)
                    .font(.system(size: 15, weight: .medium))
                    .foregroundStyle(ManagerV43.textSecondary)

                completenessCard
                findingsCard
            }
            .padding(ManagerV43.screenX)
            .padding(.bottom, 24)
        }
        .background(ManagerV43.bg)
    }

    private var completenessCard: some View {
        VStack(alignment: .leading, spacing: ManagerV43.space3) {
            Text(NSLocalizedString("mgr_completeness_section", comment: ""))
                .font(.system(size: 18, weight: .semibold))
                .foregroundStyle(ManagerV43.textPrimary)
            Text(NSLocalizedString("mgr_completeness_disclaimer", comment: ""))
                .font(.caption)
                .foregroundStyle(ManagerV43.textSecondary)

            if templates.isEmpty {
                Text(NSLocalizedString("mgr_completeness_no_templates", comment: ""))
                    .font(.subheadline)
                    .foregroundStyle(ManagerV43.textSecondary)
            } else {
                ForEach(templates) { template in
                    Button {
                        selectedTemplateId = template.id
                    } label: {
                        HStack {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(template.trade)
                                    .font(.system(size: 15, weight: .semibold))
                                    .foregroundStyle(ManagerV43.textPrimary)
                                Text(template.id)
                                    .font(.caption)
                                    .foregroundStyle(ManagerV43.textSecondary)
                                    .lineLimit(1)
                            }
                            Spacer()
                            if selectedTemplateId == template.id {
                                Image(systemName: "checkmark.circle.fill")
                                    .foregroundStyle(ManagerV43.yellow)
                            }
                        }
                        .padding(12)
                        .background(ManagerV43.cardStrong)
                        .clipShape(RoundedRectangle(cornerRadius: ManagerV43.radiusControl, style: .continuous))
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("pilot_manager_completeness_template_\(template.id)")
                }

                VStack(alignment: .leading, spacing: 8) {
                    Text(NSLocalizedString("mgr_completeness_inventory", comment: ""))
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundStyle(ManagerV43.textPrimary)
                    ForEach(Self.evidenceKinds, id: \.self) { kind in
                        Toggle(isOn: evidenceBinding(for: kind)) {
                            Text(NSLocalizedString("mgr_completeness_kind_\(kind)", comment: ""))
                                .font(.system(size: 14))
                                .foregroundStyle(ManagerV43.textSecondary)
                        }
                        .tint(ManagerV43.yellow)
                        .accessibilityIdentifier("pilot_manager_completeness_evidence_\(kind)")
                    }
                }
                .accessibilityElement(children: .contain)

                Button {
                    Task { await evaluateSelected() }
                } label: {
                    Text(isEvaluating
                         ? NSLocalizedString("mgr_completeness_evaluating", comment: "")
                         : NSLocalizedString("mgr_completeness_evaluate", comment: ""))
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundStyle(ManagerV43.yellowInk)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: 48)
                        .background(ManagerV43.yellow.opacity(isEvaluating || selectedTemplateId == nil ? 0.5 : 1))
                        .clipShape(RoundedRectangle(cornerRadius: ManagerV43.radiusControl, style: .continuous))
                }
                .disabled(isEvaluating || selectedTemplateId == nil)
                .accessibilityIdentifier("pilot_manager_completeness_evaluate")
            }

            if let evaluation {
                VStack(alignment: .leading, spacing: 8) {
                    LabeledContent(NSLocalizedString("mgr_completeness_verdict", comment: ""), value: evaluation.verdict)
                    LabeledContent(
                        NSLocalizedString("mgr_completeness_missing_required", comment: ""),
                        value: "\(evaluation.missingRequiredCount)"
                    )
                    LabeledContent(
                        NSLocalizedString("mgr_completeness_missing_recommended", comment: ""),
                        value: "\(evaluation.missingRecommendedCount)"
                    )
                    if let evaluationId {
                        Text(String(format: NSLocalizedString("mgr_completeness_eval_id_fmt", comment: ""), evaluationId))
                            .font(.caption2)
                            .foregroundStyle(ManagerV43.textSecondary)
                    }
                    if !evaluation.questions.isEmpty {
                        Text(NSLocalizedString("mgr_completeness_questions", comment: ""))
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(ManagerV43.textSecondary)
                        ForEach(evaluation.questions.prefix(6), id: \.self) { q in
                            Text("• \(q)")
                                .font(.caption)
                                .foregroundStyle(ManagerV43.textPrimary)
                        }
                    }
                }
                .padding(12)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(ManagerV43.elevated)
                .clipShape(RoundedRectangle(cornerRadius: ManagerV43.radiusControl, style: .continuous))
                .accessibilityIdentifier("pilot_manager_completeness_result")
            }
        }
        .padding(16)
        .background(ManagerV43.card)
        .clipShape(RoundedRectangle(cornerRadius: ManagerV43.radiusCard, style: .continuous))
    }

    private var findingsCard: some View {
        VStack(alignment: .leading, spacing: ManagerV43.space3) {
            Text(NSLocalizedString("mgr_recon_section", comment: ""))
                .font(.system(size: 18, weight: .semibold))
                .foregroundStyle(ManagerV43.textPrimary)
            Text(NSLocalizedString("mgr_recon_disclaimer", comment: ""))
                .font(.caption)
                .foregroundStyle(ManagerV43.textSecondary)

            if findings.isEmpty {
                Text(NSLocalizedString("mgr_recon_empty", comment: ""))
                    .font(.subheadline)
                    .foregroundStyle(ManagerV43.textSecondary)
                    .accessibilityIdentifier("pilot_manager_recon_empty")
            } else {
                ForEach(findings) { finding in
                    VStack(alignment: .leading, spacing: 6) {
                        HStack {
                            Text(finding.title)
                                .font(.system(size: 15, weight: .semibold))
                                .foregroundStyle(ManagerV43.textPrimary)
                            Spacer()
                            Text(finding.status)
                                .font(.caption2.weight(.semibold))
                                .foregroundStyle(ManagerV43.yellowInk)
                                .padding(.horizontal, 8)
                                .padding(.vertical, 4)
                                .background(ManagerV43.yellow.opacity(0.85))
                                .clipShape(Capsule())
                        }
                        Text(finding.kind)
                            .font(.caption)
                            .foregroundStyle(ManagerV43.cyan)
                        Text(finding.summary)
                            .font(.caption)
                            .foregroundStyle(ManagerV43.textSecondary)
                    }
                    .padding(12)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(ManagerV43.cardStrong)
                    .clipShape(RoundedRectangle(cornerRadius: ManagerV43.radiusControl, style: .continuous))
                    .accessibilityIdentifier("pilot_manager_recon_finding_\(finding.id)")
                }
            }
        }
        .padding(16)
        .background(ManagerV43.card)
        .clipShape(RoundedRectangle(cornerRadius: ManagerV43.radiusCard, style: .continuous))
    }

    private func loadIfNeeded() {
        guard isLoading || (templates.isEmpty && findings.isEmpty && errorMessage == nil) else { return }
        load()
    }

    private func load() {
        Task { await loadAsync() }
    }

    private func loadAsync() async {
        isLoading = true
        errorMessage = nil
        do {
            async let templatesTask = ManagerAPI.completenessTemplates(projectId: projectId)
            async let findingsTask = ManagerAPI.reconciliationFindings(projectId: projectId)
            let (t, f) = try await (templatesTask, findingsTask)
            templates = t
            findings = f
            if selectedTemplateId == nil {
                selectedTemplateId = t.first?.id
            }
            isLoading = false
        } catch let api as APIError {
            errorMessage = api.message
            isLoading = false
        } catch {
            errorMessage = error.localizedDescription
            isLoading = false
        }
    }

    private func evaluateSelected() async {
        guard let templateId = selectedTemplateId else { return }
        isEvaluating = true
        defer { isEvaluating = false }
        do {
            // Only user-selected kinds are sent as "present". Empty selection → explicit
            // INSUFFICIENT_EVIDENCE / questions (never fake PASS).
            let inventory = Self.evidenceKinds
                .filter { selectedEvidenceKinds.contains($0) }
                .map { CompletenessEvidenceInventoryItemDTO(evidenceKind: $0, status: "present", sourceRef: nil) }
            let result = try await ManagerAPI.evaluateCompleteness(
                projectId: projectId,
                templateId: templateId,
                inventory: inventory
            )
            evaluation = result.evaluation
            evaluationId = result.evaluationId
        } catch let api as APIError {
            errorMessage = api.message
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}
