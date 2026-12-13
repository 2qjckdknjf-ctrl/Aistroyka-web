//
//  ShiftEndPhotoView.swift
//  AiStroykaWorker
//
//  End-of-shift checkout requires a fresh on-site photo before the day can close.
//

import SwiftUI
import UIKit
import Shared

struct ShiftEndPhotoView: View {
    let project: ProjectDTO
    var onFinished: () -> Void
    var onCancelled: () -> Void

    @ObservedObject private var store = AppStateStoreManager.shared
    @ObservedObject private var opStore = OperationQueueStore.shared
    @ObservedObject private var executor = OperationQueueExecutor.shared
    @ObservedObject private var location = WorkerLocationService.shared

    @State private var captured: UIImage?
    @State private var showCamera = false
    @State private var ending = false
    @State private var errorMessage: String?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text(NSLocalizedString("wrk_v43_shift_end_title", comment: ""))
                        .font(.system(size: 28, weight: .semibold))
                        .foregroundStyle(WorkerV43.textPrimary)
                    Text(NSLocalizedString("wrk_v43_shift_end_photo_required", comment: ""))
                        .font(.system(size: 15))
                        .foregroundStyle(WorkerV43.textSecondary)

                    if let captured {
                        Image(uiImage: captured)
                            .resizable()
                            .scaledToFill()
                            .frame(maxWidth: .infinity)
                            .frame(height: 240)
                            .clipped()
                            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                            .accessibilityIdentifier("pilot_worker_shift_end_photo_preview")
                    } else {
                        WorkerV43HeroPhoto(height: 180, systemImage: "camera.viewfinder") {
                            Text(NSLocalizedString("wrk_v43_shift_end_photo_hint", comment: ""))
                                .font(.system(size: 14, weight: .medium))
                                .foregroundStyle(WorkerV43.textPrimary)
                        }
                    }

                    WorkerV43OutlineButton(
                        title: captured == nil
                            ? NSLocalizedString("wrk_v43_shift_end_take_photo", comment: "")
                            : NSLocalizedString("wrk_v43_shift_end_retake_photo", comment: "")
                    ) {
                        showCamera = true
                    }
                    .accessibilityIdentifier("pilot_worker_shift_end_take_photo")

                    if let errorMessage {
                        Text(errorMessage)
                            .font(.caption)
                            .foregroundStyle(WorkerV43.danger)
                    }

                    WorkerV43PrimaryButton(
                        title: NSLocalizedString("worker_end_shift", comment: ""),
                        enabled: captured != nil && !ending,
                        loading: ending,
                        action: confirmEnd
                    )
                    .accessibilityIdentifier("pilot_worker_end_shift_confirm")
                }
                .padding(WorkerV43.screenX)
            }
            .background(WorkerV43.bg.ignoresSafeArea())
            .accessibilityIdentifier("pilot_worker_shift_end")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(NSLocalizedString("worker_cancel", comment: "")) { onCancelled() }
                        .foregroundStyle(WorkerV43.yellow)
                        .accessibilityIdentifier("pilot_worker_shift_end_cancel")
                }
            }
            .fullScreenCover(isPresented: $showCamera) {
                CameraPicker(image: $captured)
                    .ignoresSafeArea()
            }
            .onAppear {
                location.requestIfNeeded(scope: WorkerSettingsStore.load().geoScope)
            }
        }
    }

    private func confirmEnd() {
        guard let captured else {
            errorMessage = NSLocalizedString("wrk_v43_shift_end_photo_required", comment: "")
            return
        }
        ending = true
        errorMessage = nil
        guard let savedPath = WorkerShiftPhotoStore.saveEndPhoto(captured) else {
            ending = false
            errorMessage = NSLocalizedString("worker_error_generic", comment: "")
            return
        }
        if WorkerV43Preview.isEnabled {
            var evidence = WorkerShiftEvidenceStore.load()
            evidence.endedAt = ISO8601DateFormatter().string(from: Date())
            evidence.endPhotoPath = savedPath
            WorkerShiftEvidenceStore.save(evidence)
        } else {
            WorkerShiftActions.endShift(
                store: store,
                opStore: opStore,
                executor: executor,
                location: location,
                endPhotoPath: savedPath
            )
        }
        ending = false
        onFinished()
    }
}

enum WorkerShiftPhotoStore {
    private static var directory: URL {
        let base = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
        let dir = base.appendingPathComponent("shift-evidence", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }

    static func saveEndPhoto(_ image: UIImage) -> String? {
        guard let data = image.jpegData(compressionQuality: 0.82) else { return nil }
        let name = "end-\(ISO8601DateFormatter().string(from: Date()).replacingOccurrences(of: ":", with: "-")).jpg"
        let url = directory.appendingPathComponent(name)
        do {
            try data.write(to: url, options: .atomic)
            return url.path
        } catch {
            return nil
        }
    }
}

enum WorkerShiftActions {
    @MainActor
    static func endShift(
        store: AppStateStoreManager,
        opStore: OperationQueueStore,
        executor: OperationQueueExecutor,
        location: WorkerLocationService,
        endPhotoPath: String?
    ) {
        let day = store.state.shift.dayId
            ?? ISO8601DateFormatter().string(from: Date()).prefix(10).replacingOccurrences(of: "-", with: "")
        var keys = store.state.shiftIdempotencyKeys[day] ?? ShiftIdempotencyKeys(startKey: nil, endKey: nil)
        if keys.endKey == nil { keys.endKey = DeviceContext.newIdempotencyKey() }
        store.save { $0.shiftIdempotencyKeys[day] = keys }
        let op = QueuedOperation(
            id: UUID().uuidString,
            type: .endShift,
            payload: OperationPayload(dayId: day),
            idempotencyKey: keys.endKey ?? DeviceContext.newIdempotencyKey(),
            dependsOn: [],
            state: .queued,
            attemptCount: 0,
            nextAttemptAt: nil,
            lastErrorCode: nil,
            lastErrorMessage: nil,
            createdAt: ISO8601DateFormatter().string(from: Date()),
            updatedAt: ISO8601DateFormatter().string(from: Date()),
            resultReportId: nil,
            resultSessionId: nil,
            resultUploadPath: nil
        )
        opStore.add(op)
        executor.runLoop()
        store.save {
            $0.shift.endedAt = ISO8601DateFormatter().string(from: Date())
            $0.shift.dayId = nil
        }
        var evidence = WorkerShiftEvidenceStore.load()
        evidence.endedAt = ISO8601DateFormatter().string(from: Date())
        evidence.endPhotoPath = endPhotoPath
        if let snap = location.snapshotEvidence() {
            evidence.latitude = snap.lat
            evidence.longitude = snap.lon
            evidence.locationAccuracy = snap.accuracy
        }
        WorkerShiftEvidenceStore.save(evidence)
    }
}
