package ai.aistroyka.customer.ui

import ai.aistroyka.customer.CustomerActionItem
import ai.aistroyka.customer.CustomerViewModel
import ai.aistroyka.customer.R
import ai.aistroyka.shared.ChangeOrderDetailDto
import ai.aistroyka.shared.ChangeOrderListItemDto
import ai.aistroyka.shared.PortalClientRequestDto
import ai.aistroyka.shared.PortalEstimateDto
import ai.aistroyka.shared.PortalProjectViewDto
import ai.aistroyka.shared.StakeholderNotificationDto
import ai.aistroyka.shared.UgcReportApi
import ai.aistroyka.shared.UgcReportRequest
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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Person
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import kotlinx.coroutines.launch
import androidx.compose.ui.Alignment
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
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
    val inCabinet = state.screen != "login" && state.screen != "subscription_required"

    AiStroykaCustomerTheme {
        Scaffold(
            containerColor = V43.navy,
            topBar = {
                TopAppBar(
                    title = { Text(stringResource(R.string.customer_topbar_title)) },
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = V43.elevated,
                        titleContentColor = V43.textPrimary,
                        actionIconContentColor = V43.yellow,
                    ),
                )
            },
            bottomBar = {
                if (inCabinet && state.screen != "project" && state.screen != "change_order") {
                    CustomerBottomBar(selected = state.tab, onSelect = vm::selectTab)
                }
            }
        ) { padding ->
            Surface(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .pilotAutomatorTag("pilot_customer_tab_shell"),
                color = V43.navy
            ) {
                when (state.screen) {
                    "login" -> LoginScreen(vm)
                    "subscription_required" -> SubscriptionRequiredScreen(vm)
                    "home" -> when (state.tab) {
                        "actions" -> ActionsScreen(vm)
                        "profile" -> ProfileScreen(vm)
                        else -> HomeScreen(vm)
                    }
                    "project" -> ProjectScreen(vm)
                    "change_order" -> ChangeOrderScreen(vm)
                    else -> LoginScreen(vm)
                }
            }
        }
    }
}

@Composable
private fun CustomerBottomBar(selected: String, onSelect: (String) -> Unit) {
    data class Tab(val id: String, val labelRes: Int, val icon: ImageVector, val tag: String)
    val tabs = listOf(
        Tab("projects", R.string.customer_tab_projects, Icons.Filled.Home, "pilot_customer_tab_projects"),
        Tab("actions", R.string.customer_tab_actions, Icons.Filled.CheckCircle, "pilot_customer_tab_actions"),
        Tab("profile", R.string.customer_tab_profile, Icons.Filled.Person, "pilot_customer_tab_profile"),
    )
    NavigationBar(containerColor = V43.elevated, contentColor = V43.textPrimary) {
        tabs.forEach { tab ->
            NavigationBarItem(
                selected = selected == tab.id,
                onClick = { onSelect(tab.id) },
                icon = { Icon(tab.icon, contentDescription = stringResource(tab.labelRes)) },
                label = { Text(stringResource(tab.labelRes)) },
                colors = NavigationBarItemDefaults.colors(
                    selectedIconColor = V43.yellow,
                    selectedTextColor = V43.yellow,
                    indicatorColor = V43.navy,
                    unselectedIconColor = V43.textSecondary,
                    unselectedTextColor = V43.textSecondary,
                ),
                modifier = Modifier.pilotAutomatorTag(tab.tag),
            )
        }
    }
}

@Composable
private fun SubscriptionRequiredScreen(vm: CustomerViewModel) {
    val state by vm.state.collectAsState()
    val lifecycleOwner = androidx.compose.ui.platform.LocalLifecycleOwner.current
    androidx.compose.runtime.DisposableEffect(lifecycleOwner) {
        val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
            if (event == androidx.lifecycle.Lifecycle.Event.ON_RESUME) {
                vm.recheckSubscriptionAccess()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }
    val ctaRes = if (state.gateUsesRegisterCta) {
        R.string.customer_subscription_register_and_pay
    } else {
        R.string.customer_subscription_choose_plan
    }
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(V43.screenX)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            text = stringResource(R.string.customer_subscription_required_title),
            style = MaterialTheme.typography.titleLarge,
            color = V43.textPrimary,
        )
        Spacer(Modifier.height(12.dp))
        Text(
            text = stringResource(R.string.customer_subscription_required_body),
            style = MaterialTheme.typography.bodyMedium,
            color = V43.textSecondary,
        )
        Spacer(Modifier.height(20.dp))
        V43PrimaryButton(
            onClick = { vm.openChoosePlan() },
            enabled = true,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Text(stringResource(ctaRes))
        }
        Spacer(Modifier.height(12.dp))
        TextButton(onClick = { vm.logout() }) {
            Text(stringResource(R.string.action_sign_out))
        }
    }
}

@Composable
private fun LoginScreen(vm: CustomerViewModel) {
    val state by vm.state.collectAsState()
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(V43.screenX)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        V43Card {
            Column(
                Modifier.padding(V43.space4),
                verticalArrangement = Arrangement.spacedBy(V43.space3),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(
                    stringResource(R.string.customer_login_headline),
                    style = MaterialTheme.typography.headlineSmall,
                    color = V43.textPrimary,
                )
                Text(
                    stringResource(R.string.customer_login_subhead),
                    style = MaterialTheme.typography.bodyMedium,
                    color = V43.textSecondary,
                )
                V43TextField(
                    value = state.email,
                    onValueChange = { vm.setEmail(it) },
                    label = stringResource(R.string.label_email),
                    modifier = Modifier.pilotAutomatorTag("pilot_customer_email"),
                    enabled = !state.busy,
                )
                V43TextField(
                    value = state.password,
                    onValueChange = { vm.setPassword(it) },
                    label = stringResource(R.string.label_password),
                    visualTransformation = PasswordVisualTransformation(),
                    modifier = Modifier.pilotAutomatorTag("pilot_customer_password"),
                    enabled = !state.busy,
                )
                state.banner?.let {
                    Text(it, color = V43.danger)
                }
                V43PrimaryButton(
                    onClick = { vm.login() },
                    enabled = !state.busy,
                    modifier = Modifier.pilotAutomatorTag("pilot_customer_sign_in"),
                ) {
                    if (state.busy) {
                        CircularProgressIndicator(Modifier.size(24.dp), color = V43.yellowInk)
                    } else {
                        Text(stringResource(R.string.action_sign_in))
                    }
                }
                Text(
                    stringResource(R.string.customer_login_no_invite_hint),
                    style = MaterialTheme.typography.bodySmall,
                    color = V43.textSecondary,
                )
                TextButton(
                    onClick = { vm.openRegisterOnWebsite() },
                    modifier = Modifier.pilotAutomatorTag("pilot_customer_register_website"),
                ) {
                    Text(stringResource(R.string.customer_login_register_on_website))
                }
            }
        }
    }
}

@Composable
private fun ActionsScreen(vm: CustomerViewModel) {
    val state by vm.state.collectAsState()
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(V43.screenX)
            .verticalScroll(rememberScrollState())
            .pilotAutomatorTag("pilot_customer_actions"),
        verticalArrangement = Arrangement.spacedBy(V43.space3),
    ) {
        Text(
            stringResource(R.string.customer_actions_title),
            style = MaterialTheme.typography.titleLarge,
            color = V43.textPrimary,
        )
        state.banner?.let { Text(it, color = V43.danger) }
        if (state.actionsBusy) {
            CircularProgressIndicator(color = V43.yellow)
        } else if (state.actions.isEmpty()) {
            Text(stringResource(R.string.customer_actions_empty), color = V43.textSecondary)
        }
        state.actions.forEach { item: CustomerActionItem ->
            V43Card(
                modifier = Modifier
                    .clickable { vm.openProject(item.projectId) }
                    .pilotAutomatorTag("pilot_customer_action_${item.id}"),
            ) {
                Column(Modifier.padding(V43.space4), verticalArrangement = Arrangement.spacedBy(V43.space2)) {
                    Text(item.title, style = MaterialTheme.typography.titleSmall, color = V43.textPrimary)
                    Text(item.projectName, style = MaterialTheme.typography.bodySmall, color = V43.yellow)
                    Text(stringResource(item.kindLabelRes), style = MaterialTheme.typography.bodySmall, color = V43.textSecondary)
                }
            }
        }
        V43SecondaryButton(onClick = { vm.refreshActions() }, enabled = !state.actionsBusy) {
            Text(stringResource(R.string.action_refresh))
        }
    }
}

@Composable
private fun ProfileScreen(vm: CustomerViewModel) {
    val state by vm.state.collectAsState()
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(V43.screenX)
            .verticalScroll(rememberScrollState())
            .pilotAutomatorTag("pilot_customer_profile"),
        verticalArrangement = Arrangement.spacedBy(V43.space3),
    ) {
        Text(
            stringResource(R.string.customer_profile_title),
            style = MaterialTheme.typography.titleLarge,
            color = V43.textPrimary,
        )
        state.signedInEmail?.let {
            Text(
                it,
                style = MaterialTheme.typography.bodyMedium,
                color = V43.yellow,
                modifier = Modifier.pilotAutomatorTag("pilot_customer_profile_email"),
            )
        }
        V43Card {
            Column(Modifier.padding(V43.space4), verticalArrangement = Arrangement.spacedBy(V43.space2)) {
                Text(stringResource(R.string.customer_profile_what_you_see), style = MaterialTheme.typography.titleSmall, color = V43.textPrimary)
                Text(stringResource(R.string.customer_profile_what_you_see_body), color = V43.textSecondary)
            }
        }
        V43Card {
            Column(Modifier.padding(V43.space4), verticalArrangement = Arrangement.spacedBy(V43.space2)) {
                Text(stringResource(R.string.customer_profile_native_hint), style = MaterialTheme.typography.titleSmall, color = V43.textPrimary)
                Text(stringResource(R.string.customer_profile_native_hint_body), color = V43.textSecondary)
            }
        }
        CustomerUgcReportCard()
        V43SecondaryButton(
            onClick = { vm.logout() },
            modifier = Modifier.pilotAutomatorTag("pilot_customer_profile_sign_out"),
        ) {
            Text(stringResource(R.string.action_sign_out))
        }
    }
}

@Composable
private fun HomeScreen(vm: CustomerViewModel) {
    val state by vm.state.collectAsState()
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(V43.screenX)
            .verticalScroll(rememberScrollState())
            .pilotAutomatorTag("pilot_customer_home"),
        verticalArrangement = Arrangement.spacedBy(V43.space3),
    ) {
        state.meSummary?.let {
            Text(it, style = MaterialTheme.typography.titleMedium, color = V43.textPrimary)
        }
        Text(
            stringResource(R.string.customer_home_title),
            style = MaterialTheme.typography.titleLarge,
            color = V43.textPrimary,
        )
        state.banner?.let {
            Text(it, color = V43.danger)
            TextButton(onClick = { vm.clearBanner() }) {
                Text(stringResource(R.string.action_dismiss), color = V43.textSecondary)
            }
        }
        if (state.projects.isEmpty() && !state.busy) {
            Text(
                stringResource(R.string.customer_home_empty),
                color = V43.textSecondary
            )
        }
        state.projects.forEach { project ->
            V43Card(
                modifier = Modifier
                    .clickable { vm.openProject(project.id) }
                    .pilotAutomatorTag("pilot_customer_project_${project.id}"),
            ) {
                Column(Modifier.padding(V43.space4)) {
                    Text(
                        project.name ?: project.id,
                        style = MaterialTheme.typography.titleSmall,
                        color = V43.textPrimary,
                    )
                    Spacer(Modifier.height(V43.space2))
                    Text(
                        stringResource(R.string.customer_project_open),
                        style = MaterialTheme.typography.bodySmall,
                        color = V43.yellow,
                    )
                }
            }
        }
        V43SecondaryButton(
            onClick = { vm.refreshBootstrap() },
            enabled = !state.busy,
            modifier = Modifier.pilotAutomatorTag("pilot_customer_refresh"),
        ) {
            Text(stringResource(R.string.action_refresh))
        }
        if (state.busy) {
            CircularProgressIndicator(Modifier.padding(V43.space2), color = V43.yellow)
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
            .padding(V43.screenX)
            .verticalScroll(rememberScrollState())
            .pilotAutomatorTag("pilot_customer_project_detail"),
        verticalArrangement = Arrangement.spacedBy(V43.space2),
    ) {
        TextButton(onClick = { vm.backToHome() }) {
            Text(stringResource(R.string.action_back), color = V43.yellow)
        }
        state.banner?.let { Text(it, color = V43.danger) }
        state.actionMessage?.let {
            Text(
                it,
                color = V43.yellow,
                modifier = Modifier.pilotAutomatorTag("pilot_customer_respond_status"),
            )
        }
        if (view == null) {
            if (state.busy) CircularProgressIndicator(color = V43.yellow)
            return
        }
        Text(
            view.project.name ?: view.project.id,
            style = MaterialTheme.typography.titleLarge,
            color = V43.textPrimary,
        )
        ProgressBlock(view)
        NotificationsBlock(state.notifications, state.notificationsUnread, vm)
        RequestsBlock(view.clientRequests, vm)
        EstimatesBlock(view.customerEstimates, vm)
        ChangeOrdersBlock(state.changeOrders, vm)
        DocumentsBlock(view)
        Spacer(Modifier.height(V43.space3))
        V43SecondaryButton(
            onClick = { state.selectedProjectId?.let { vm.openProject(it) } },
            enabled = !state.busy,
        ) {
            Text(stringResource(R.string.action_refresh))
        }
    }
}

@Composable
private fun ProgressBlock(view: PortalProjectViewDto) {
    val progress = view.progress
    val done = progress?.tasksDone ?: 0
    val total = progress?.tasksTotal ?: 0
    V43Card {
        Column(Modifier.padding(V43.space4), verticalArrangement = Arrangement.spacedBy(V43.space2)) {
            Text(
                stringResource(R.string.customer_progress_title),
                style = MaterialTheme.typography.titleMedium,
                color = V43.textPrimary,
            )
            Text(
                if (total == 0) stringResource(R.string.customer_progress_none)
                else stringResource(R.string.customer_progress_fmt, done, total),
                color = V43.textSecondary,
            )
        }
    }
}

@Composable
private fun NotificationsBlock(
    items: List<StakeholderNotificationDto>,
    unread: Int,
    vm: CustomerViewModel,
) {
    Text(
        stringResource(R.string.customer_notifications_title) +
            if (unread > 0) " ($unread)" else "",
        style = MaterialTheme.typography.titleMedium,
        color = V43.textPrimary,
        modifier = if (unread > 0) Modifier.pilotAutomatorTag("pilot_customer_notifications_unread") else Modifier,
    )
    if (items.isEmpty()) {
        Text(stringResource(R.string.customer_notifications_empty), color = V43.textSecondary)
    }
    items.take(12).forEach { item ->
        V43Card(modifier = Modifier.pilotAutomatorTag("pilot_customer_notification_${item.id}")) {
            Column(
                Modifier.padding(V43.space4),
                verticalArrangement = Arrangement.spacedBy(V43.space2),
            ) {
                Text(item.title ?: item.kind.orEmpty(), style = MaterialTheme.typography.titleSmall, color = V43.textPrimary)
                item.body?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = V43.textSecondary) }
                if (item.isUnread) {
                    TextButton(
                        onClick = { vm.markNotificationRead(item.id) },
                        modifier = Modifier.pilotAutomatorTag("pilot_customer_notification_mark_read_${item.id}"),
                    ) {
                        Text(stringResource(R.string.customer_notification_mark_read), color = V43.yellow)
                    }
                }
            }
        }
    }
}

@Composable
private fun RequestsBlock(items: List<PortalClientRequestDto>, vm: CustomerViewModel) {
    Text(
        stringResource(R.string.customer_requests_title),
        style = MaterialTheme.typography.titleMedium,
        color = V43.textPrimary,
    )
    if (items.isEmpty()) {
        Text(stringResource(R.string.customer_requests_empty), color = V43.textSecondary)
    }
    items.take(8).forEach { item ->
        V43Card {
            Column(
                Modifier.padding(V43.space4),
                verticalArrangement = Arrangement.spacedBy(V43.space3),
            ) {
                Text(item.title ?: item.id, style = MaterialTheme.typography.titleSmall, color = V43.textPrimary)
                item.instructions?.let {
                    Text(it, style = MaterialTheme.typography.bodySmall, color = V43.textSecondary)
                }
                if ((item.status ?: "").lowercase() in setOf("open", "pending", "sent")) {
                    DecisionRow(
                        onApprove = { vm.respondRequest(item.id, "approve") },
                        onReject = { vm.respondRequest(item.id, "reject") },
                    )
                }
            }
        }
    }
}

@Composable
private fun EstimatesBlock(items: List<PortalEstimateDto>, vm: CustomerViewModel) {
    Text(
        stringResource(R.string.customer_estimates_title),
        style = MaterialTheme.typography.titleMedium,
        color = V43.textPrimary,
    )
    if (items.isEmpty()) {
        Text(stringResource(R.string.customer_estimates_empty), color = V43.textSecondary)
    }
    items.take(8).forEach { item ->
        V43Card {
            Column(
                Modifier.padding(V43.space4),
                verticalArrangement = Arrangement.spacedBy(V43.space3),
            ) {
                Text(item.title ?: item.id, style = MaterialTheme.typography.titleSmall, color = V43.textPrimary)
                Text(
                    listOfNotNull(item.status, item.totalAmount?.toString(), item.currency).joinToString(" · "),
                    style = MaterialTheme.typography.bodySmall,
                    color = V43.textSecondary,
                )
                if ((item.status ?: "").lowercase() == "sent") {
                    DecisionRow(
                        onApprove = { vm.respondEstimate(item.id, "approve") },
                        onReject = { vm.respondEstimate(item.id, "reject") },
                        approveTag = "pilot_customer_estimate_approve_${item.id}",
                        rejectTag = "pilot_customer_estimate_reject_${item.id}",
                    )
                }
            }
        }
    }
}

@Composable
private fun ChangeOrdersBlock(items: List<ChangeOrderListItemDto>, vm: CustomerViewModel) {
    Text(
        stringResource(R.string.customer_change_orders_title),
        style = MaterialTheme.typography.titleMedium,
        color = V43.textPrimary,
    )
    if (items.isEmpty()) {
        Text(stringResource(R.string.customer_change_orders_empty), color = V43.textSecondary)
    }
    items.take(12).forEach { item ->
        V43Card(
            modifier = Modifier
                .clickable { vm.openChangeOrder(item.id) }
                .pilotAutomatorTag("pilot_customer_change_order_${item.id}"),
        ) {
            Column(Modifier.padding(V43.space4), verticalArrangement = Arrangement.spacedBy(V43.space2)) {
                Text(item.title ?: item.id, style = MaterialTheme.typography.titleSmall, color = V43.textPrimary)
                Text(item.status.orEmpty(), style = MaterialTheme.typography.bodySmall, color = V43.textSecondary)
                if (item.needsCustomerDecision) {
                    Text(
                        stringResource(R.string.customer_change_order_decision_needed),
                        color = V43.yellow,
                        style = MaterialTheme.typography.labelSmall,
                    )
                }
            }
        }
    }
}

@Composable
private fun DocumentsBlock(view: PortalProjectViewDto) {
    Text(
        stringResource(R.string.customer_documents_title),
        style = MaterialTheme.typography.titleMedium,
        color = V43.textPrimary,
    )
    if (view.documents.isEmpty()) {
        Text(stringResource(R.string.customer_documents_empty), color = V43.textSecondary)
    }
    view.documents.take(8).forEach { doc ->
        V43Card {
            Text(
                "${doc.title ?: "—"} · ${doc.status.orEmpty()}",
                style = MaterialTheme.typography.bodySmall,
                color = V43.textPrimary,
                modifier = Modifier.padding(V43.space4),
            )
        }
    }
}

@Composable
private fun ChangeOrderScreen(vm: CustomerViewModel) {
    val state by vm.state.collectAsState()
    val detail: ChangeOrderDetailDto? = state.selectedChangeOrder
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(V43.screenX)
            .verticalScroll(rememberScrollState())
            .pilotAutomatorTag("pilot_customer_change_order_detail"),
        verticalArrangement = Arrangement.spacedBy(V43.space3),
    ) {
        TextButton(onClick = { vm.backToProject() }) {
            Text(stringResource(R.string.action_back), color = V43.yellow)
        }
        if (detail == null) {
            if (state.busy) CircularProgressIndicator(color = V43.yellow)
            return
        }
        Text(detail.title ?: detail.id, style = MaterialTheme.typography.titleLarge, color = V43.textPrimary)
        Text(
            detail.status.orEmpty(),
            color = V43.yellow,
            modifier = Modifier.pilotAutomatorTag("pilot_customer_change_order_status"),
        )
        detail.description?.let {
            V43Card {
                Column(Modifier.padding(V43.space4), verticalArrangement = Arrangement.spacedBy(V43.space2)) {
                    Text(
                        stringResource(R.string.customer_change_order_what_changed),
                        style = MaterialTheme.typography.titleSmall,
                        color = V43.textPrimary,
                    )
                    Text(it, color = V43.textSecondary)
                }
            }
        }
        state.actionMessage?.let {
            Text(it, modifier = Modifier.pilotAutomatorTag("pilot_customer_change_order_respond_status"), color = V43.yellow)
        }
        if (detail.needsCustomerDecision) {
            Text(stringResource(R.string.customer_change_order_decision_needed), color = V43.textPrimary)
            DecisionRow(
                onApprove = { vm.respondChangeOrder("approve") },
                onReject = { vm.respondChangeOrder("reject") },
                enabled = !state.busy,
                approveTag = "pilot_customer_change_order_approve",
                rejectTag = "pilot_customer_change_order_reject",
            )
        }
    }
}

@Composable
private fun DecisionRow(
    onApprove: () -> Unit,
    onReject: () -> Unit,
    enabled: Boolean = true,
    approveTag: String? = null,
    rejectTag: String? = null,
) {
    Row(
        Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(V43.space2),
    ) {
        V43PrimaryButton(
            onClick = onApprove,
            enabled = enabled,
            modifier = Modifier
                .weight(1f)
                .then(if (approveTag != null) Modifier.pilotAutomatorTag(approveTag) else Modifier),
        ) {
            Text(stringResource(R.string.customer_approve))
        }
        V43DangerButton(
            onClick = onReject,
            enabled = enabled,
            modifier = Modifier
                .weight(1f)
                .then(if (rejectTag != null) Modifier.pilotAutomatorTag(rejectTag) else Modifier),
        ) {
            Text(stringResource(R.string.customer_reject))
        }
    }
}

@Composable
private fun CustomerUgcReportCard() {
    var open by remember { mutableStateOf(false) }
    var kind by remember { mutableStateOf("content") }
    var contentType by remember { mutableStateOf("task_message") }
    var target by remember { mutableStateOf("") }
    var details by remember { mutableStateOf("") }
    var status by remember { mutableStateOf<String?>(null) }
    var sending by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val saved = stringResource(R.string.ugc_report_saved)
    val failed = stringResource(R.string.ugc_report_failed)
    OutlinedButton(onClick = { open = true }, modifier = Modifier.fillMaxWidth().pilotAutomatorTag("pilot_ugc_report_link")) {
        Text(stringResource(R.string.ugc_report_title))
    }
    status?.let { Text(it, color = V43.textSecondary) }
    if (open) {
        AlertDialog(
            onDismissRequest = { if (!sending) open = false },
            title = { Text(stringResource(R.string.ugc_report_title)) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = target, onValueChange = { target = it }, label = { Text(stringResource(R.string.ugc_report_target)) })
                    OutlinedTextField(value = details, onValueChange = { details = it }, label = { Text(stringResource(R.string.ugc_report_details)) })
                    TextButton(onClick = { kind = if (kind == "content") "user" else "content" }, enabled = !sending) {
                        Text(if (kind == "user") stringResource(R.string.ugc_report_kind_user) else stringResource(R.string.ugc_report_kind_content))
                    }
                    if (kind == "content") {
                        Text(stringResource(R.string.ugc_report_content_type), color = V43.textSecondary)
                        TextButton(
                            onClick = {
                                contentType = when (contentType) {
                                    "report" -> "task_message"
                                    "task_message" -> "document"
                                    "document" -> "photo"
                                    else -> "report"
                                }
                            },
                            enabled = !sending,
                        ) {
                            Text(
                                stringResource(
                                    when (contentType) {
                                        "report" -> R.string.ugc_report_content_report
                                        "document" -> R.string.ugc_report_content_document
                                        "photo" -> R.string.ugc_report_content_photo
                                        else -> R.string.ugc_report_content_task_message
                                    }
                                )
                            )
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(
                    enabled = !sending,
                    onClick = {
                        if (sending) return@TextButton
                        sending = true
                        scope.launch {
                            status = try {
                                val body = if (kind == "user") {
                                    UgcReportRequest(kind = "user", targetUserId = target.trim(), reason = "other", details = details.trim())
                                } else {
                                    UgcReportRequest(kind = "content", contentType = contentType, targetId = target.trim(), reason = "other", details = details.trim())
                                }
                                UgcReportApi.submit(body)
                                saved
                            } catch (_: Exception) {
                                failed
                            }
                            sending = false
                            open = false
                        }
                    },
                ) { Text(stringResource(R.string.ugc_report_submit)) }
            },
            dismissButton = {
                TextButton(enabled = !sending, onClick = { open = false }) { Text(stringResource(R.string.action_dismiss)) }
            },
        )
    }
}
