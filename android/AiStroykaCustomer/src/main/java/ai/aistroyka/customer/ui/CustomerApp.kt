package ai.aistroyka.customer.ui

import ai.aistroyka.customer.CustomerViewModel
import ai.aistroyka.customer.R
import ai.aistroyka.shared.ChangeOrderDetailDto
import ai.aistroyka.shared.ChangeOrderListItemDto
import ai.aistroyka.shared.PortalClientRequestDto
import ai.aistroyka.shared.PortalEstimateDto
import ai.aistroyka.shared.PortalProjectViewDto
import ai.aistroyka.shared.StakeholderNotificationDto
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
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
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel

@OptIn(ExperimentalComposeUiApi::class)
private fun Modifier.pilotAutomatorTag(tag: String): Modifier =
    semantics { testTagsAsResourceId = true }.testTag(tag)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CustomerApp() {
    val vm: CustomerViewModel = viewModel()
    val state by vm.state.collectAsState()

    AiStroykaCustomerTheme {
        Scaffold(
            topBar = {
                TopAppBar(
                    title = { Text(stringResource(R.string.customer_topbar_title)) },
                    actions = {
                        if (state.screen != "login") {
                            TextButton(onClick = { vm.logout() }) {
                                Text(stringResource(R.string.action_sign_out))
                            }
                        }
                    }
                )
            }
        ) { padding ->
            Surface(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding),
                color = MaterialTheme.colorScheme.background
            ) {
                when (state.screen) {
                    "login" -> LoginScreen(vm)
                    "home" -> HomeScreen(vm)
                    "project" -> ProjectScreen(vm)
                    "change_order" -> ChangeOrderScreen(vm)
                    else -> LoginScreen(vm)
                }
            }
        }
    }
}

@Composable
private fun LoginScreen(vm: CustomerViewModel) {
    val state by vm.state.collectAsState()
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(stringResource(R.string.customer_login_headline), style = MaterialTheme.typography.headlineSmall)
        Spacer(Modifier.height(8.dp))
        Text(
            stringResource(R.string.customer_login_subhead),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Spacer(Modifier.height(16.dp))
        OutlinedTextField(
            value = state.email,
            onValueChange = { vm.setEmail(it) },
            label = { Text(stringResource(R.string.label_email)) },
            modifier = Modifier
                .fillMaxWidth()
                .pilotAutomatorTag("pilot_customer_email"),
            singleLine = true,
            enabled = !state.busy
        )
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = state.password,
            onValueChange = { vm.setPassword(it) },
            label = { Text(stringResource(R.string.label_password)) },
            visualTransformation = PasswordVisualTransformation(),
            modifier = Modifier
                .fillMaxWidth()
                .pilotAutomatorTag("pilot_customer_password"),
            singleLine = true,
            enabled = !state.busy
        )
        Spacer(Modifier.height(16.dp))
        state.banner?.let {
            Text(it, color = MaterialTheme.colorScheme.error)
            Spacer(Modifier.height(8.dp))
        }
        Button(
            onClick = { vm.login() },
            enabled = !state.busy,
            modifier = Modifier
                .fillMaxWidth()
                .pilotAutomatorTag("pilot_customer_sign_in")
        ) {
            if (state.busy) {
                CircularProgressIndicator(Modifier.size(24.dp), color = MaterialTheme.colorScheme.onPrimary)
            } else {
                Text(stringResource(R.string.action_sign_in))
            }
        }
    }
}

@Composable
private fun HomeScreen(vm: CustomerViewModel) {
    val state by vm.state.collectAsState()
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp)
            .verticalScroll(rememberScrollState())
            .pilotAutomatorTag("pilot_customer_home")
    ) {
        state.meSummary?.let { Text(it, style = MaterialTheme.typography.titleMedium) }
        Spacer(Modifier.height(8.dp))
        Text(stringResource(R.string.customer_home_title), style = MaterialTheme.typography.titleLarge)
        Spacer(Modifier.height(12.dp))
        state.banner?.let {
            Text(it, color = MaterialTheme.colorScheme.error)
            TextButton(onClick = { vm.clearBanner() }) { Text(stringResource(R.string.action_dismiss)) }
        }
        if (state.projects.isEmpty() && !state.busy) {
            Text(
                stringResource(R.string.customer_home_empty),
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        state.projects.forEach { project ->
            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 6.dp)
                    .clickable { vm.openProject(project.id) }
                    .pilotAutomatorTag("pilot_customer_project_${project.id}"),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
            ) {
                Column(Modifier.padding(14.dp)) {
                    Text(project.name ?: project.id, style = MaterialTheme.typography.titleSmall)
                    Text(
                        stringResource(R.string.customer_project_open),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.primary
                    )
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        TextButton(
            onClick = { vm.refreshBootstrap() },
            enabled = !state.busy,
            modifier = Modifier.pilotAutomatorTag("pilot_customer_refresh")
        ) {
            Text(stringResource(R.string.action_refresh))
        }
        if (state.busy) {
            CircularProgressIndicator(Modifier.padding(8.dp))
        }
    }
}

@Composable
private fun ProjectScreen(vm: CustomerViewModel) {
    val state by vm.state.collectAsState()
    val view = state.projectView
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp)
            .verticalScroll(rememberScrollState())
            .pilotAutomatorTag("pilot_customer_project_detail")
    ) {
        TextButton(onClick = { vm.backToHome() }) { Text(stringResource(R.string.action_back)) }
        state.banner?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        state.actionMessage?.let {
            Text(it, color = MaterialTheme.colorScheme.primary, modifier = Modifier.pilotAutomatorTag("pilot_customer_respond_status"))
        }
        if (view == null) {
            if (state.busy) CircularProgressIndicator()
            return
        }
        Text(view.project.name ?: view.project.id, style = MaterialTheme.typography.titleLarge)
        ProgressBlock(view)
        NotificationsBlock(state.notifications, state.notificationsUnread, vm)
        RequestsBlock(view.clientRequests, vm)
        EstimatesBlock(view.customerEstimates, vm)
        ChangeOrdersBlock(state.changeOrders, vm)
        DocumentsBlock(view)
        Spacer(Modifier.height(12.dp))
        TextButton(onClick = { state.selectedProjectId?.let { vm.openProject(it) } }, enabled = !state.busy) {
            Text(stringResource(R.string.action_refresh))
        }
    }
}

@Composable
private fun ProgressBlock(view: PortalProjectViewDto) {
    val progress = view.progress
    val done = progress?.tasksDone ?: 0
    val total = progress?.tasksTotal ?: 0
    Spacer(Modifier.height(12.dp))
    Text(stringResource(R.string.customer_progress_title), style = MaterialTheme.typography.titleMedium)
    Text(
        if (total == 0) stringResource(R.string.customer_progress_none)
        else stringResource(R.string.customer_progress_fmt, done, total),
        color = MaterialTheme.colorScheme.onSurfaceVariant
    )
}

@Composable
private fun NotificationsBlock(
    items: List<StakeholderNotificationDto>,
    unread: Int,
    vm: CustomerViewModel,
) {
    Spacer(Modifier.height(16.dp))
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text(stringResource(R.string.customer_notifications_title), style = MaterialTheme.typography.titleMedium)
        if (unread > 0) {
            Text(
                " ($unread)",
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.pilotAutomatorTag("pilot_customer_notifications_unread")
            )
        }
    }
    if (items.isEmpty()) {
        Text(stringResource(R.string.customer_notifications_empty), color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
    items.take(12).forEach { item ->
        Card(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 4.dp)
                .pilotAutomatorTag("pilot_customer_notification_${item.id}")
        ) {
            Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(item.title ?: item.kind.orEmpty(), style = MaterialTheme.typography.titleSmall)
                item.body?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                if (item.isUnread) {
                    TextButton(
                        onClick = { vm.markNotificationRead(item.id) },
                        modifier = Modifier.pilotAutomatorTag("pilot_customer_notification_mark_read_${item.id}")
                    ) {
                        Text(stringResource(R.string.customer_notification_mark_read))
                    }
                }
            }
        }
    }
}

@Composable
private fun RequestsBlock(items: List<PortalClientRequestDto>, vm: CustomerViewModel) {
    Spacer(Modifier.height(16.dp))
    Text(stringResource(R.string.customer_requests_title), style = MaterialTheme.typography.titleMedium)
    if (items.isEmpty()) {
        Text(stringResource(R.string.customer_requests_empty), color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
    items.take(8).forEach { item ->
        Card(modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
            Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(item.title ?: item.id, style = MaterialTheme.typography.titleSmall)
                item.instructions?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                if ((item.status ?: "").lowercase() in setOf("open", "pending", "sent")) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = { vm.respondRequest(item.id, "approve") }) {
                            Text(stringResource(R.string.customer_approve))
                        }
                        Button(onClick = { vm.respondRequest(item.id, "reject") }) {
                            Text(stringResource(R.string.customer_reject))
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun EstimatesBlock(items: List<PortalEstimateDto>, vm: CustomerViewModel) {
    Spacer(Modifier.height(16.dp))
    Text(stringResource(R.string.customer_estimates_title), style = MaterialTheme.typography.titleMedium)
    if (items.isEmpty()) {
        Text(stringResource(R.string.customer_estimates_empty), color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
    items.take(8).forEach { item ->
        Card(modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
            Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(item.title ?: item.id, style = MaterialTheme.typography.titleSmall)
                Text(
                    listOfNotNull(item.status, item.totalAmount?.toString(), item.currency).joinToString(" · "),
                    style = MaterialTheme.typography.bodySmall
                )
                if ((item.status ?: "").lowercase() == "sent") {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { vm.respondEstimate(item.id, "approve") },
                            modifier = Modifier.pilotAutomatorTag("pilot_customer_estimate_approve_${item.id}")
                        ) { Text(stringResource(R.string.customer_approve)) }
                        Button(
                            onClick = { vm.respondEstimate(item.id, "reject") },
                            modifier = Modifier.pilotAutomatorTag("pilot_customer_estimate_reject_${item.id}")
                        ) { Text(stringResource(R.string.customer_reject)) }
                    }
                }
            }
        }
    }
}

@Composable
private fun ChangeOrdersBlock(items: List<ChangeOrderListItemDto>, vm: CustomerViewModel) {
    Spacer(Modifier.height(16.dp))
    Text(stringResource(R.string.customer_change_orders_title), style = MaterialTheme.typography.titleMedium)
    if (items.isEmpty()) {
        Text(stringResource(R.string.customer_change_orders_empty), color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
    items.take(12).forEach { item ->
        Card(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 4.dp)
                .clickable { vm.openChangeOrder(item.id) }
                .pilotAutomatorTag("pilot_customer_change_order_${item.id}")
        ) {
            Column(Modifier.padding(12.dp)) {
                Text(item.title ?: item.id, style = MaterialTheme.typography.titleSmall)
                Text(item.status.orEmpty(), style = MaterialTheme.typography.bodySmall)
                if (item.needsCustomerDecision) {
                    Text(
                        stringResource(R.string.customer_change_order_decision_needed),
                        color = MaterialTheme.colorScheme.primary,
                        style = MaterialTheme.typography.labelSmall
                    )
                }
            }
        }
    }
}

@Composable
private fun DocumentsBlock(view: PortalProjectViewDto) {
    Spacer(Modifier.height(16.dp))
    Text(stringResource(R.string.customer_documents_title), style = MaterialTheme.typography.titleMedium)
    if (view.documents.isEmpty()) {
        Text(stringResource(R.string.customer_documents_empty), color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
    view.documents.take(8).forEach { doc ->
        Text("${doc.title ?: "—"} · ${doc.status.orEmpty()}", style = MaterialTheme.typography.bodySmall)
    }
}

@Composable
private fun ChangeOrderScreen(vm: CustomerViewModel) {
    val state by vm.state.collectAsState()
    val detail: ChangeOrderDetailDto? = state.selectedChangeOrder
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp)
            .verticalScroll(rememberScrollState())
            .pilotAutomatorTag("pilot_customer_change_order_detail")
    ) {
        TextButton(onClick = { vm.backToProject() }) { Text(stringResource(R.string.action_back)) }
        if (detail == null) {
            if (state.busy) CircularProgressIndicator()
            return
        }
        Text(detail.title ?: detail.id, style = MaterialTheme.typography.titleLarge)
        Text(
            detail.status.orEmpty(),
            color = MaterialTheme.colorScheme.primary,
            modifier = Modifier.pilotAutomatorTag("pilot_customer_change_order_status")
        )
        detail.description?.let {
            Spacer(Modifier.height(8.dp))
            Text(stringResource(R.string.customer_change_order_what_changed), style = MaterialTheme.typography.titleSmall)
            Text(it)
        }
        state.actionMessage?.let {
            Text(it, modifier = Modifier.pilotAutomatorTag("pilot_customer_change_order_respond_status"))
        }
        if (detail.needsCustomerDecision) {
            Spacer(Modifier.height(12.dp))
            Text(stringResource(R.string.customer_change_order_decision_needed))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = { vm.respondChangeOrder("approve") },
                    enabled = !state.busy,
                    modifier = Modifier.pilotAutomatorTag("pilot_customer_change_order_approve")
                ) { Text(stringResource(R.string.customer_approve)) }
                Button(
                    onClick = { vm.respondChangeOrder("reject") },
                    enabled = !state.busy,
                    modifier = Modifier.pilotAutomatorTag("pilot_customer_change_order_reject")
                ) { Text(stringResource(R.string.customer_reject)) }
            }
        }
    }
}
