package ai.aistroyka.manager.ui

import ai.aistroyka.manager.ManagerViewModel
import ai.aistroyka.manager.R
import ai.aistroyka.shared.DefectEventDto
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.testTagsAsResourceId
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp

@OptIn(ExperimentalComposeUiApi::class)
private fun Modifier.pilotAutomatorTag(tag: String): Modifier =
    semantics { testTagsAsResourceId = true }.testTag(tag)

/** Phase 8 — thin project punch list (read-only; mirrors web `GET /api/v1/projects/:id/defects`). */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun DefectsListScreen(vm: ManagerViewModel) {
    val state by vm.state.collectAsState()
    val projectName = state.projects.firstOrNull { it.id == state.selectedProjectId }?.name
        ?: state.selectedProjectId.orEmpty()

    Column(
        Modifier
            .fillMaxSize()
            .pilotAutomatorTag("pilot_manager_defect_list_screen")
    ) {
        Row(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            TextButton(onClick = { vm.backToHome() }) {
                Text(stringResource(R.string.manager_home), color = V43.yellow)
            }
            TextButton(
                onClick = { vm.loadDefects() },
                enabled = !state.defectsBusy,
                modifier = Modifier.pilotAutomatorTag("pilot_manager_defect_refresh"),
            ) {
                Text(stringResource(R.string.action_refresh), color = V43.yellow)
            }
        }
        Column(Modifier.padding(horizontal = V43.screenX)) {
            Text(
                text = stringResource(R.string.manager_defects_title),
                style = MaterialTheme.typography.titleLarge,
                color = V43.textPrimary,
            )
            Text(
                text = projectName,
                style = MaterialTheme.typography.bodyMedium,
                color = V43.textSecondary,
            )
            state.banner?.let {
                Spacer(Modifier.height(8.dp))
                Text(it, color = V43.danger)
            }
        }
        Spacer(Modifier.height(V43.space3))
        when {
            state.defectsBusy && state.defects.isEmpty() -> {
                Column(
                    Modifier.fillMaxSize(),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) { CircularProgressIndicator(color = V43.yellow) }
            }
            state.defects.isEmpty() -> {
                Text(
                    text = stringResource(R.string.manager_defects_empty),
                    style = MaterialTheme.typography.bodyMedium,
                    color = V43.textSecondary,
                    modifier = Modifier
                        .padding(horizontal = V43.screenX)
                        .pilotAutomatorTag("pilot_manager_defect_empty"),
                )
            }
            else -> {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(V43.screenX),
                    verticalArrangement = Arrangement.spacedBy(V43.space3),
                ) {
                    items(state.defects, key = { it.id }) { d ->
                        // Row owns the tag + click so Maestro sees one merged node (same pattern as reports).
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .pilotAutomatorTag("pilot_manager_defect_row_${d.id}")
                                .clickable { vm.openDefectDetail(d.id) }
                        ) {
                            V43Card {
                                Column(
                                    Modifier.padding(V43.space3),
                                    verticalArrangement = Arrangement.spacedBy(4.dp),
                                ) {
                                    Row(
                                        Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Text(
                                            d.title,
                                            style = MaterialTheme.typography.titleSmall,
                                            color = V43.textPrimary,
                                            maxLines = 2,
                                            overflow = TextOverflow.Ellipsis,
                                            modifier = Modifier.weight(1f),
                                        )
                                        Spacer(Modifier.size(8.dp))
                                        Text(
                                            defectStatusLabel(d.status),
                                            style = MaterialTheme.typography.labelMedium,
                                            color = V43.yellow,
                                        )
                                    }
                                    if (d.isBlocking) {
                                        Text(
                                            stringResource(R.string.manager_defects_blocking),
                                            style = MaterialTheme.typography.labelSmall,
                                            color = V43.danger,
                                        )
                                    }
                                    d.dueDate?.let {
                                        Text(
                                            stringResource(R.string.manager_defects_due_fmt, it),
                                            style = MaterialTheme.typography.bodySmall,
                                            color = V43.textSecondary,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

/** Defect detail (manager audience includes events; stakeholder subset renders without them). */
@Composable
internal fun DefectDetailScreen(vm: ManagerViewModel) {
    val state by vm.state.collectAsState()
    val detail = state.defectDetail

    Column(
        Modifier
            .fillMaxSize()
            .pilotAutomatorTag("pilot_manager_defect_detail_screen")
    ) {
        TextButton(
            onClick = { vm.backToDefects() },
            modifier = Modifier
                .padding(horizontal = 16.dp, vertical = 8.dp)
                .pilotAutomatorTag("pilot_manager_defect_back"),
        ) {
            Text(stringResource(R.string.action_back), color = V43.yellow)
        }
        if (state.defectsBusy && detail == null) {
            Column(
                Modifier.fillMaxSize(),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally,
            ) { CircularProgressIndicator(color = V43.yellow) }
            return
        }
        if (detail == null) {
            Text(
                text = state.banner ?: stringResource(R.string.manager_defects_no_detail),
                color = V43.danger,
                modifier = Modifier.padding(V43.screenX),
            )
            return
        }
        Column(
            Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(V43.screenX),
            verticalArrangement = Arrangement.spacedBy(V43.space3),
        ) {
            state.banner?.let { Text(it, color = V43.danger) }
            Text(
                detail.title,
                style = MaterialTheme.typography.titleLarge,
                color = V43.textPrimary,
                modifier = Modifier.pilotAutomatorTag("pilot_manager_defect_title"),
            )
            V43Card(Modifier.pilotAutomatorTag("pilot_manager_defect_summary")) {
                Column(
                    Modifier.padding(V43.space4),
                    verticalArrangement = Arrangement.spacedBy(V43.space2),
                ) {
                    Text(
                        stringResource(R.string.manager_defects_status_fmt, defectStatusLabel(detail.status)),
                        color = V43.yellow,
                        style = MaterialTheme.typography.bodyMedium,
                    )
                    if (detail.isBlocking) {
                        Text(
                            stringResource(R.string.manager_defects_blocking),
                            color = V43.danger,
                            style = MaterialTheme.typography.bodySmall,
                        )
                    }
                    detail.severity?.let {
                        Text(
                            stringResource(R.string.manager_defects_severity_fmt, it),
                            color = V43.textSecondary,
                            style = MaterialTheme.typography.bodySmall,
                        )
                    }
                    detail.dueDate?.let {
                        Text(
                            stringResource(R.string.manager_defects_due_fmt, it),
                            color = V43.textSecondary,
                            style = MaterialTheme.typography.bodySmall,
                        )
                    }
                    detail.createdAt?.let {
                        Text(
                            stringResource(R.string.manager_defects_created_fmt, it),
                            color = V43.textSecondary,
                            style = MaterialTheme.typography.bodySmall,
                        )
                    }
                    detail.resolvedAt?.let {
                        Text(
                            stringResource(R.string.manager_defects_resolved_fmt, it),
                            color = V43.textSecondary,
                            style = MaterialTheme.typography.bodySmall,
                        )
                    }
                }
            }
            if (!detail.description.isNullOrBlank()) {
                Text(
                    detail.description!!,
                    style = MaterialTheme.typography.bodyMedium,
                    color = V43.textPrimary,
                )
            }
            if (!detail.resolutionNote.isNullOrBlank()) {
                Text(
                    stringResource(R.string.manager_defects_resolution_fmt, detail.resolutionNote!!),
                    style = MaterialTheme.typography.bodyMedium,
                    color = V43.textSecondary,
                )
            }
            if (detail.events.isNotEmpty()) {
                Text(
                    stringResource(R.string.manager_defects_history),
                    style = MaterialTheme.typography.titleMedium,
                    color = V43.textPrimary,
                )
                detail.events.forEach { ev -> DefectEventRow(ev) }
            }
        }
    }
}

@Composable
private fun DefectEventRow(ev: DefectEventDto) {
    V43Card(Modifier.pilotAutomatorTag("pilot_manager_defect_event_${ev.id}")) {
        Column(Modifier.padding(V43.space3), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            val from = ev.fromStatus?.let { defectStatusLabel(it) } ?: "—"
            Text(
                "$from → ${defectStatusLabel(ev.toStatus)}",
                style = MaterialTheme.typography.bodyMedium,
                color = V43.textPrimary,
            )
            ev.createdAt?.let {
                Text(it, style = MaterialTheme.typography.bodySmall, color = V43.textSecondary)
            }
            if (!ev.note.isNullOrBlank()) {
                Text(ev.note!!, style = MaterialTheme.typography.bodySmall, color = V43.textSecondary)
            }
        }
    }
}

@Composable
private fun defectStatusLabel(status: String): String = when (status) {
    "open" -> stringResource(R.string.manager_defect_status_open)
    "in_progress" -> stringResource(R.string.manager_defect_status_in_progress)
    "ready_for_verification" -> stringResource(R.string.manager_defect_status_ready_for_verification)
    "resolved" -> stringResource(R.string.manager_defect_status_resolved)
    "closed" -> stringResource(R.string.manager_defect_status_closed)
    else -> status
}
