package ai.aistroyka.customer.ui

import ai.aistroyka.customer.R
import ai.aistroyka.shared.AccountDeletionController
import ai.aistroyka.shared.AccountDeletionFailure
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Person
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource

@Composable
internal fun AccountDeletionAction(controller: AccountDeletionController) {
    val state by controller.state.collectAsState()
    var showConfirmation by rememberSaveable { mutableStateOf(false) }
    IconButton(onClick = { controller.clearFailure(); showConfirmation = true }, enabled = !state.deleting,
        modifier = Modifier.testTag("account_delete_open")) {
        Icon(Icons.Filled.Person, contentDescription = stringResource(R.string.account_delete_action))
    }
    if (showConfirmation && !state.deleted) {
        val failureRes = when (state.failure) {
            AccountDeletionFailure.UNRESOLVED -> R.string.account_delete_unresolved
            AccountDeletionFailure.LOCAL_CLEANUP -> R.string.account_delete_local_cleanup
            AccountDeletionFailure.AUTH_REQUIRED -> R.string.account_delete_auth_required
            AccountDeletionFailure.BLOCKED -> R.string.account_delete_blocked
            AccountDeletionFailure.UNAVAILABLE -> R.string.account_delete_unavailable
            null -> null
        }
        AlertDialog(
            onDismissRequest = { if (!state.deleting) showConfirmation = false },
            title = { Text(stringResource(R.string.account_delete_title)) },
            text = { Text(stringResource(failureRes ?: R.string.account_delete_explanation)) },
            confirmButton = {
                TextButton(onClick = controller::deleteConfirmed, enabled = !state.deleting,
                    modifier = Modifier.testTag("account_delete_confirm")) {
                    Text(stringResource(if (state.deleting) R.string.account_delete_working else R.string.account_delete_confirm))
                }
            },
            dismissButton = {
                TextButton(onClick = { showConfirmation = false }, enabled = !state.deleting,
                    modifier = Modifier.testTag("account_delete_cancel")) {
                    Text(stringResource(R.string.account_delete_cancel))
                }
            },
        )
    }
}
