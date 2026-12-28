package ai.aistroyka.customer

import android.app.Application
import android.content.Intent
import android.net.Uri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import ai.aistroyka.shared.AccountDeletionApi
import ai.aistroyka.shared.ApiError
import ai.aistroyka.shared.AuthService
import ai.aistroyka.shared.BillingAccessApi
import ai.aistroyka.shared.BillingWebsiteUrls
import ai.aistroyka.shared.ProductLegalLinks
import ai.aistroyka.shared.ChangeOrderDetailDto
import ai.aistroyka.shared.ChangeOrderListItemDto
import ai.aistroyka.shared.CustomerApi
import ai.aistroyka.shared.CustomerAuthGate
import ai.aistroyka.shared.CustomerChangeOrdersLoad
import ai.aistroyka.shared.CustomerNotificationErrorState
import ai.aistroyka.shared.CustomerNotificationsLoad
import ai.aistroyka.shared.PortalProjectDto
import ai.aistroyka.shared.PortalProjectViewDto
import ai.aistroyka.shared.SessionStore
import ai.aistroyka.shared.StakeholderNotificationDto
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.Locale

data class CustomerActionItem(
    val id: String,
    val projectId: String,
    val projectName: String,
    val title: String,
    val kindLabelRes: Int,
)

data class CustomerUiState(
    val email: String = "",
    val password: String = "",
    /** login | home | project | change_order | subscription_required */
    val screen: String = "login",
    /** projects | actions | profile — only when authenticated cabinet */
    val tab: String = "projects",
    val busy: Boolean = false,
    val banner: String? = null,
    val meSummary: String? = null,
    val signedInEmail: String? = null,
    val projects: List<PortalProjectDto> = emptyList(),
    val actions: List<CustomerActionItem> = emptyList(),
    val actionsBusy: Boolean = false,
    val selectedProjectId: String? = null,
    val projectView: PortalProjectViewDto? = null,
    val changeOrders: List<ChangeOrderListItemDto> = emptyList(),
    val changeOrdersMessage: String? = null,
    val selectedChangeOrder: ChangeOrderDetailDto? = null,
    val notifications: List<StakeholderNotificationDto> = emptyList(),
    val notificationsUnread: Int = 0,
    val notificationsMessage: String? = null,
    val actionMessage: String? = null,
    val choosePlanUrl: String = BillingWebsiteUrls.registerAndSubscribe(),
    val registerUrl: String = BillingWebsiteUrls.registerAndSubscribe(),
    val gateUsesRegisterCta: Boolean = true,
)

class CustomerViewModel(application: Application) : AndroidViewModel(application) {
    private val app: Application = getApplication()
    private val _state = MutableStateFlow(CustomerUiState())
    val state: StateFlow<CustomerUiState> = _state.asStateFlow()
    private var projectLoadGeneration: Int = 0

    init {
        if (SessionStore.hasSession()) {
            viewModelScope.launch {
                val allowed = refreshBillingAccess()
                if (!allowed) {
                    _state.update { it.copy(screen = "subscription_required", busy = false, banner = null) }
                } else {
                    refreshBootstrap()
                }
            }
        }
    }

    fun setEmail(v: String) = _state.update { it.copy(email = v) }
    fun setPassword(v: String) = _state.update { it.copy(password = v) }
    fun clearBanner() = _state.update { it.copy(banner = null) }
    fun clearActionMessage() = _state.update { it.copy(actionMessage = null) }

    private suspend fun refreshBillingAccess(): Boolean {
        return try {
            val locale = Locale.getDefault().language.ifBlank { "en" }
            val status = BillingAccessApi.fetchStatus(locale)
            // Invite-only: never point Customer at contractor register→subscribe.
            val planUrl = BillingWebsiteUrls.resolveCustomerChoosePlan(status, locale)
            val registerUrl = BillingWebsiteUrls.customerLogin(locale)
            _state.update {
                it.copy(
                    choosePlanUrl = planUrl,
                    registerUrl = registerUrl,
                    gateUsesRegisterCta = false,
                )
            }
            status.allowed
        } catch (_: Exception) {
            // Offline, 5xx, and auth transport failures are not an unpaid plan.
            true
        }
    }

    fun openChoosePlan() {
        openUrl(_state.value.choosePlanUrl)
    }

    /** Recheck after returning from website Checkout / login→subscribe. */
    fun recheckSubscriptionAccess() {
        if (_state.value.screen != "subscription_required" || _state.value.busy) return
        viewModelScope.launch {
            _state.update { it.copy(busy = true, banner = null) }
            val allowed = refreshBillingAccess()
            if (!allowed) {
                _state.update { it.copy(busy = false, screen = "subscription_required") }
                return@launch
            }
            refreshBootstrap()
        }
    }

    fun openRegisterOnWebsite() {
        // Misnamed legacy entry: Customer remains invite-only (website login, not contractor signup).
        openUrl(_state.value.registerUrl.ifBlank { BillingWebsiteUrls.customerLogin() })
    }

    private fun openUrl(url: String) {
        runCatching {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            app.startActivity(intent)
        }
    }

    fun login() {
        val email = _state.value.email.trim()
        val password = _state.value.password
        if (email.isEmpty() || password.isEmpty()) {
            _state.update { it.copy(banner = app.getString(R.string.customer_error_enter_credentials)) }
            return
        }
        viewModelScope.launch {
            _state.update { it.copy(busy = true, banner = null) }
            try {
                AuthService.signIn(email, password)
                val allowed = refreshBillingAccess()
                if (!allowed) {
                    _state.update { it.copy(busy = false, screen = "subscription_required") }
                    return@launch
                }
                refreshBootstrap()
            } catch (e: ApiError) {
                handleApiError(e)
            } catch (e: Exception) {
                _state.update {
                    it.copy(busy = false, banner = e.message ?: app.getString(R.string.customer_error_sign_in_failed))
                }
            }
        }
    }

    fun logout() {
        viewModelScope.launch {
            AuthService.signOut()
            _state.value = CustomerUiState()
        }
    }

    fun openPrivacyPolicy() {
        openUrl(ProductLegalLinks.pageUrl(ProductLegalLinks.Page.PRIVACY))
    }

    fun openTerms() {
        openUrl(ProductLegalLinks.pageUrl(ProductLegalLinks.Page.TERMS))
    }

    fun deleteAccount() {
        viewModelScope.launch {
            _state.update { it.copy(busy = true, banner = null) }
            try {
                val result = AccountDeletionApi.deleteOwnAccount()
                if (!result.deleted) {
                    _state.update { it.copy(busy = false, banner = app.getString(R.string.account_delete_failed)) }
                    return@launch
                }
                AuthService.signOut()
                _state.value = CustomerUiState()
            } catch (_: Exception) {
                _state.update { it.copy(busy = false, banner = app.getString(R.string.account_delete_failed)) }
            }
        }
    }

    fun refreshBootstrap() {
        viewModelScope.launch {
            _state.update { it.copy(busy = true, banner = null) }
            try {
                val me = CustomerApi.me().data
                val role = me?.role
                if (CustomerAuthGate.contractorRoleUsingWrongApp(role)) {
                    AuthService.signOut()
                    _state.value = CustomerUiState(banner = app.getString(R.string.customer_error_use_manager))
                    return@launch
                }
                if (!CustomerAuthGate.allowsCustomerSession(role)) {
                    AuthService.signOut()
                    _state.value = CustomerUiState(banner = app.getString(R.string.customer_error_not_customer))
                    return@launch
                }
                val projects = CustomerApi.portalProjects()
                val summary = listOfNotNull(
                    role?.let { app.getString(R.string.customer_me_role_fmt, it) },
                    me?.email,
                ).joinToString(" · ").ifEmpty { app.getString(R.string.customer_signed_in) }
                _state.update {
                    it.copy(
                        busy = false,
                        screen = "home",
                        tab = "projects",
                        meSummary = summary,
                        signedInEmail = me?.email,
                        projects = projects,
                    )
                }
            } catch (e: ApiError) {
                handleApiError(e)
            } catch (e: Exception) {
                _state.update {
                    it.copy(busy = false, banner = e.message ?: app.getString(R.string.customer_error_bootstrap_failed))
                }
            }
        }
    }

    fun openProject(projectId: String) {
        _state.update {
            val sameProject = it.selectedProjectId == projectId
            it.copy(
                screen = "project",
                selectedProjectId = projectId,
                projectView = null,
                changeOrders = if (sameProject) it.changeOrders else emptyList(),
                changeOrdersMessage = if (sameProject) it.changeOrdersMessage else null,
                notifications = emptyList(),
                notificationsMessage = null,
                selectedChangeOrder = null,
                actionMessage = null,
                banner = null,
            )
        }
        loadProject(projectId)
    }

    fun backToHome() {
        projectLoadGeneration += 1
        _state.update {
            it.copy(
                screen = "home",
                tab = "projects",
                selectedProjectId = null,
                projectView = null,
                changeOrders = emptyList(),
                changeOrdersMessage = null,
                notifications = emptyList(),
                notificationsMessage = null,
                selectedChangeOrder = null,
                actionMessage = null,
            )
        }
    }

    fun selectTab(tab: String) {
        projectLoadGeneration += 1
        _state.update {
            it.copy(
                tab = tab,
                screen = "home",
                selectedProjectId = null,
                projectView = null,
                selectedChangeOrder = null,
                actionMessage = null,
            )
        }
        if (tab == "actions") {
            refreshActions()
        }
    }

    fun refreshActions() {
        viewModelScope.launch {
            _state.update { it.copy(actionsBusy = true, banner = null) }
            try {
                val projects = _state.value.projects.ifEmpty { CustomerApi.portalProjects() }
                val collected = mutableListOf<CustomerActionItem>()
                for (project in projects) {
                    collected += actionsForProject(project)
                }
                _state.update {
                    it.copy(
                        actionsBusy = false,
                        projects = if (it.projects.isEmpty()) projects else it.projects,
                        actions = collected.sortedBy { row -> row.projectName.lowercase() },
                    )
                }
            } catch (e: ApiError) {
                handleApiError(e)
            } catch (e: Exception) {
                _state.update {
                    it.copy(
                        actionsBusy = false,
                        banner = e.message ?: app.getString(R.string.customer_actions_error),
                    )
                }
            }
        }
    }

    private suspend fun actionsForProject(project: PortalProjectDto): List<CustomerActionItem> {
        return try {
            val view = CustomerApi.portalProject(project.id)
            val changeOrders = try {
                CustomerApi.changeOrders(project.id)
            } catch (_: Exception) {
                emptyList()
            }
            val projectName = project.name ?: project.id
            val rows = mutableListOf<CustomerActionItem>()
            for (request in view.clientRequests) {
                if ((request.status ?: "").lowercase() == "open" &&
                    (request.actionMode ?: "") == "action_required"
                ) {
                    rows += CustomerActionItem(
                        id = "req-${request.id}",
                        projectId = project.id,
                        projectName = projectName,
                        title = request.title ?: request.id,
                        kindLabelRes = R.string.customer_actions_kind_request,
                    )
                }
            }
            for (estimate in view.customerEstimates) {
                if ((estimate.status ?: "").lowercase() == "sent") {
                    rows += CustomerActionItem(
                        id = "est-${estimate.id}",
                        projectId = project.id,
                        projectName = projectName,
                        title = estimate.title ?: estimate.id,
                        kindLabelRes = R.string.customer_actions_kind_estimate,
                    )
                }
            }
            for (order in changeOrders) {
                if (order.needsCustomerDecision) {
                    rows += CustomerActionItem(
                        id = "co-${order.id}",
                        projectId = project.id,
                        projectName = projectName,
                        title = order.title ?: order.id,
                        kindLabelRes = R.string.customer_actions_kind_change_order,
                    )
                }
            }
            rows
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun backToProject() {
        val projectId = _state.value.selectedProjectId
        _state.update { it.copy(screen = "project", selectedChangeOrder = null) }
        if (projectId != null) loadProject(projectId)
    }

    fun openChangeOrder(changeOrderId: String) {
        val projectId = _state.value.selectedProjectId ?: return
        viewModelScope.launch {
            _state.update { it.copy(busy = true, banner = null) }
            try {
                val detail = CustomerApi.changeOrder(projectId, changeOrderId)
                _state.update {
                    it.copy(busy = false, screen = "change_order", selectedChangeOrder = detail)
                }
            } catch (e: ApiError) {
                handleApiError(e)
            } catch (e: Exception) {
                _state.update {
                    it.copy(busy = false, banner = e.message ?: app.getString(R.string.customer_error_load_failed))
                }
            }
        }
    }

    fun respondChangeOrder(decision: String) {
        val projectId = _state.value.selectedProjectId ?: return
        val changeOrderId = _state.value.selectedChangeOrder?.id ?: return
        val expectedUpdatedAt = _state.value.selectedChangeOrder?.updatedAt?.trim().orEmpty()
        if (expectedUpdatedAt.isEmpty()) return
        viewModelScope.launch {
            _state.update { it.copy(busy = true, actionMessage = null) }
            try {
                val detail = CustomerApi.respondToChangeOrder(projectId, changeOrderId, decision, expectedUpdatedAt)
                _state.update {
                    it.copy(
                        busy = false,
                        selectedChangeOrder = detail,
                        actionMessage = app.getString(R.string.customer_respond_ok),
                    )
                }
            } catch (e: ApiError) {
                _state.update { it.copy(busy = false, actionMessage = mapApiErrorMessage(e)) }
            } catch (e: Exception) {
                _state.update {
                    it.copy(busy = false, actionMessage = e.message ?: app.getString(R.string.customer_respond_error))
                }
            }
        }
    }

    fun respondEstimate(estimateId: String, decision: String) {
        val projectId = _state.value.selectedProjectId ?: return
        viewModelScope.launch {
            _state.update { it.copy(busy = true, actionMessage = null) }
            try {
                CustomerApi.respondToEstimate(projectId, estimateId, decision)
                _state.update { it.copy(busy = false, actionMessage = app.getString(R.string.customer_respond_ok)) }
                loadProject(projectId)
            } catch (e: ApiError) {
                _state.update { it.copy(busy = false, actionMessage = mapApiErrorMessage(e)) }
            } catch (e: Exception) {
                _state.update {
                    it.copy(busy = false, actionMessage = e.message ?: app.getString(R.string.customer_respond_error))
                }
            }
        }
    }

    fun respondRequest(requestId: String, decision: String) {
        val projectId = _state.value.selectedProjectId ?: return
        viewModelScope.launch {
            _state.update { it.copy(busy = true, actionMessage = null) }
            try {
                CustomerApi.respondToPortalDecision(projectId, requestId, decision)
                _state.update { it.copy(busy = false, actionMessage = app.getString(R.string.customer_respond_ok)) }
                loadProject(projectId)
            } catch (e: ApiError) {
                _state.update { it.copy(busy = false, actionMessage = mapApiErrorMessage(e)) }
            } catch (e: Exception) {
                _state.update {
                    it.copy(busy = false, actionMessage = e.message ?: app.getString(R.string.customer_respond_error))
                }
            }
        }
    }

    fun markNotificationRead(notificationId: String) {
        val projectId = _state.value.selectedProjectId ?: return
        viewModelScope.launch {
            try {
                CustomerApi.markStakeholderNotificationRead(projectId, notificationId)
                _state.update {
                    it.copy(
                        actionMessage = CustomerNotificationErrorState.afterMarkReadAttempt(
                            previous = it.actionMessage,
                            succeeded = true,
                            failureMessage = null,
                        ),
                    )
                }
                loadProject(projectId)
            } catch (e: ApiError) {
                _state.update {
                    it.copy(
                        actionMessage = CustomerNotificationErrorState.afterMarkReadAttempt(
                            previous = it.actionMessage,
                            succeeded = false,
                            failureMessage = mapApiErrorMessage(e),
                        ),
                    )
                }
            } catch (e: Exception) {
                _state.update {
                    it.copy(
                        actionMessage = CustomerNotificationErrorState.afterMarkReadAttempt(
                            previous = it.actionMessage,
                            succeeded = false,
                            failureMessage = e.message ?: app.getString(R.string.customer_notification_mark_error),
                        ),
                    )
                }
            }
        }
    }

    private fun loadProject(projectId: String) {
        val generation = ++projectLoadGeneration
        val previousChangeOrders =
            if (_state.value.selectedProjectId == projectId) {
                _state.value.changeOrders
            } else {
                emptyList()
            }
        viewModelScope.launch {
            if (!isCurrentProjectLoad(generation, projectId)) {
                discardStaleProjectLoad()
                return@launch
            }
            _state.update { it.copy(busy = true, banner = null) }
            try {
                val view = CustomerApi.portalProject(projectId)
                val changeOrdersLoad = try {
                    CustomerChangeOrdersLoad.afterFetch(
                        previousItems = previousChangeOrders,
                        succeeded = true,
                        items = CustomerApi.changeOrders(projectId),
                        failureMessage = null,
                    )
                } catch (e: Exception) {
                    CustomerChangeOrdersLoad.afterFetch(
                        previousItems = previousChangeOrders,
                        succeeded = false,
                        items = null,
                        failureMessage = (e as? ApiError)?.let { mapApiErrorMessage(it) }
                            ?: e.message
                            ?: app.getString(R.string.customer_change_orders_error),
                    )
                }
                val notificationsLoad = try {
                    val page = CustomerApi.stakeholderNotifications(projectId)
                    CustomerNotificationsLoad.afterFetch(
                        previousItems = _state.value.notifications,
                        previousUnread = _state.value.notificationsUnread,
                        succeeded = true,
                        items = page.data,
                        unread = page.unread,
                        failureMessage = null,
                    )
                } catch (e: Exception) {
                    CustomerNotificationsLoad.afterFetch(
                        previousItems = _state.value.notifications,
                        previousUnread = _state.value.notificationsUnread,
                        succeeded = false,
                        items = null,
                        unread = null,
                        failureMessage = (e as? ApiError)?.let { mapApiErrorMessage(it) }
                            ?: e.message
                            ?: app.getString(R.string.customer_notifications_error),
                    )
                }
                if (!isCurrentProjectLoad(generation, projectId)) {
                    discardStaleProjectLoad()
                    return@launch
                }
                _state.update {
                    it.copy(
                        busy = false,
                        projectView = view,
                        changeOrders = changeOrdersLoad.items,
                        changeOrdersMessage = changeOrdersLoad.error,
                        notifications = notificationsLoad.items,
                        notificationsUnread = notificationsLoad.unread,
                        notificationsMessage = notificationsLoad.error,
                    )
                }
            } catch (e: ApiError) {
                if (!isCurrentProjectLoad(generation, projectId)) {
                    discardStaleProjectLoad()
                    return@launch
                }
                handleApiError(e)
            } catch (e: Exception) {
                if (!isCurrentProjectLoad(generation, projectId)) {
                    discardStaleProjectLoad()
                    return@launch
                }
                _state.update {
                    it.copy(busy = false, banner = e.message ?: app.getString(R.string.customer_error_load_failed))
                }
            }
        }
    }

    private fun isCurrentProjectLoad(generation: Int, projectId: String): Boolean {
        return generation == projectLoadGeneration && _state.value.selectedProjectId == projectId
    }

    private fun discardStaleProjectLoad() {
        if (_state.value.selectedProjectId == null) {
            _state.update { it.copy(busy = false) }
        }
    }

    private suspend fun handleApiError(e: ApiError) {
        val message = mapApiErrorMessage(e)
        if (e.isUnauthorized) {
            AuthService.signOut()
            _state.value = CustomerUiState(banner = message)
            return
        }
        _state.update { it.copy(busy = false, banner = message) }
    }

    private fun mapApiErrorMessage(e: ApiError): String {
        val code = e.statusCode
        return when {
            code == 401 -> app.getString(R.string.customer_api_session_expired)
            code == 403 -> app.getString(R.string.customer_api_forbidden)
            code == 404 -> app.getString(R.string.customer_api_not_found)
            code != null && code in 500..599 -> app.getString(R.string.customer_api_server_error)
            else -> e.message.ifBlank { app.getString(R.string.customer_api_request_failed) }
        }
    }
}
