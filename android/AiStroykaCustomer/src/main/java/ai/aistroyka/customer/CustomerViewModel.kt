package ai.aistroyka.customer

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import ai.aistroyka.shared.ApiError
import ai.aistroyka.shared.AuthService
import ai.aistroyka.shared.ChangeOrderDetailDto
import ai.aistroyka.shared.ChangeOrderListItemDto
import ai.aistroyka.shared.CustomerApi
import ai.aistroyka.shared.CustomerAuthGate
import ai.aistroyka.shared.PortalProjectDto
import ai.aistroyka.shared.PortalProjectViewDto
import ai.aistroyka.shared.SessionStore
import ai.aistroyka.shared.StakeholderNotificationDto
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class CustomerUiState(
    val email: String = "",
    val password: String = "",
    /** login | home | project | change_order */
    val screen: String = "login",
    val busy: Boolean = false,
    val banner: String? = null,
    val meSummary: String? = null,
    val projects: List<PortalProjectDto> = emptyList(),
    val selectedProjectId: String? = null,
    val projectView: PortalProjectViewDto? = null,
    val changeOrders: List<ChangeOrderListItemDto> = emptyList(),
    val selectedChangeOrder: ChangeOrderDetailDto? = null,
    val notifications: List<StakeholderNotificationDto> = emptyList(),
    val notificationsUnread: Int = 0,
    val actionMessage: String? = null,
)

class CustomerViewModel(application: Application) : AndroidViewModel(application) {
    private val app: Application = getApplication()
    private val _state = MutableStateFlow(CustomerUiState())
    val state: StateFlow<CustomerUiState> = _state.asStateFlow()

    init {
        if (SessionStore.hasSession()) {
            refreshBootstrap()
        }
    }

    fun setEmail(v: String) = _state.update { it.copy(email = v) }
    fun setPassword(v: String) = _state.update { it.copy(password = v) }
    fun clearBanner() = _state.update { it.copy(banner = null) }
    fun clearActionMessage() = _state.update { it.copy(actionMessage = null) }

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
                        meSummary = summary,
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
            it.copy(
                screen = "project",
                selectedProjectId = projectId,
                projectView = null,
                changeOrders = emptyList(),
                notifications = emptyList(),
                selectedChangeOrder = null,
                actionMessage = null,
                banner = null,
            )
        }
        loadProject(projectId)
    }

    fun backToHome() {
        _state.update {
            it.copy(
                screen = "home",
                selectedProjectId = null,
                projectView = null,
                changeOrders = emptyList(),
                notifications = emptyList(),
                selectedChangeOrder = null,
                actionMessage = null,
            )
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
        viewModelScope.launch {
            _state.update { it.copy(busy = true, actionMessage = null) }
            try {
                val detail = CustomerApi.respondToChangeOrder(projectId, changeOrderId, decision)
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
                loadProject(projectId)
            } catch (e: ApiError) {
                _state.update { it.copy(actionMessage = mapApiErrorMessage(e)) }
            } catch (e: Exception) {
                _state.update {
                    it.copy(actionMessage = e.message ?: app.getString(R.string.customer_notification_mark_error))
                }
            }
        }
    }

    private fun loadProject(projectId: String) {
        viewModelScope.launch {
            _state.update { it.copy(busy = true, banner = null) }
            try {
                val view = CustomerApi.portalProject(projectId)
                val changeOrders = try {
                    CustomerApi.changeOrders(projectId)
                } catch (_: Exception) {
                    emptyList()
                }
                val notificationsPage = try {
                    CustomerApi.stakeholderNotifications(projectId)
                } catch (_: Exception) {
                    null
                }
                _state.update {
                    it.copy(
                        busy = false,
                        projectView = view,
                        changeOrders = changeOrders,
                        notifications = notificationsPage?.data.orEmpty(),
                        notificationsUnread = notificationsPage?.unread ?: 0,
                    )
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
