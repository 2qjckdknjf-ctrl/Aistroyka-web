//
//  DocumentPreviewView.swift
//  AiStroykaWorker
//

import Shared
import QuickLook
import SwiftUI
import UIKit

struct DocumentPreviewView: View {
    let document: WorkerDocumentDTO
    @State private var localURL: URL?

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text(document.title)
                .font(.system(size: 22, weight: .semibold))
                .foregroundStyle(WorkerV43.textPrimary)
            Text("\(WorkerV43Copy.documentType(document.type)) · \(WorkerV43Copy.documentStatus(document.status))")
                .font(.system(size: 14))
                .foregroundStyle(WorkerV43.cyan)
            if let remote = document.previewURL, !remote.isFileURL {
                CompanionContentView(
                    url: remote, kind: .evidence, title: document.title,
                    unavailableTitle: NSLocalizedString("worker_content_unavailable", comment: ""),
                    retryTitle: NSLocalizedString("worker_retry", comment: "")
                )
                .frame(maxWidth: .infinity, minHeight: 360)
            } else if let localURL {
                WorkerQuickLook(url: localURL)
                    .frame(maxWidth: .infinity, minHeight: 360)
                    .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            } else {
                WorkerV43EmptyState(
                    title: NSLocalizedString("wrk_v43_doc_preview_pending", comment: ""),
                    detail: NSLocalizedString("wrk_v43_doc_preview_pending_detail", comment: ""),
                    systemImage: "doc.richtext",
                    retry: document.previewURL == nil ? nil : load
                )
            }
            Spacer()
        }
        .padding(WorkerV43.screenX)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(WorkerV43.bg.ignoresSafeArea())
        .navigationTitle(NSLocalizedString("wrk_v43_documents", comment: ""))
        .onAppear { load() }
    }

    private func load() {
        guard let remote = document.previewURL else { return }
        if remote.isFileURL {
            localURL = remote
        }
    }
}

struct WorkerQuickLook: UIViewControllerRepresentable {
    let url: URL

    func makeUIViewController(context: Context) -> QLPreviewController {
        let controller = QLPreviewController()
        controller.dataSource = context.coordinator
        return controller
    }

    func updateUIViewController(_ uiViewController: QLPreviewController, context: Context) {
        context.coordinator.url = url
        uiViewController.reloadData()
    }

    func makeCoordinator() -> Coordinator {
        Coordinator(url: url)
    }

    final class Coordinator: NSObject, QLPreviewControllerDataSource {
        var url: URL
        init(url: URL) { self.url = url }
        func numberOfPreviewItems(in controller: QLPreviewController) -> Int { 1 }
        func previewController(_ controller: QLPreviewController, previewItemAt index: Int) -> QLPreviewItem {
            url as QLPreviewItem
        }
    }
}
