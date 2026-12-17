package ai.aistroyka.manager

import android.content.Context
import java.util.Locale

/** API values remain unchanged; only their user-visible labels are translated. */
internal fun managerReportStatusResource(status: String?): Int =
    when (status?.trim()?.lowercase(Locale.ROOT)) {
        "submitted" -> R.string.manager_status_submitted
        "approved" -> R.string.manager_status_approved
        "rejected" -> R.string.manager_status_rejected
        "changes_requested", "needs_changes" -> R.string.manager_status_changes_requested
        "open" -> R.string.manager_status_open
        else -> R.string.manager_status_unknown
    }

internal fun managerAnalysisStatusResource(status: String?): Int =
    when (status?.trim()?.lowercase(Locale.ROOT)) {
        "not_requested" -> R.string.manager_analysis_status_not_requested
        "pending" -> R.string.manager_analysis_status_pending
        "running" -> R.string.manager_analysis_status_running
        "done", "completed", "success" -> R.string.manager_analysis_status_completed
        "failed", "error" -> R.string.manager_analysis_status_failed
        else -> R.string.manager_status_unknown
    }

internal fun managerReviewSavedMessage(context: Context, status: String?): String =
    context.getString(
        R.string.manager_action_review_saved_fmt,
        context.getString(managerReportStatusResource(status)),
    )
