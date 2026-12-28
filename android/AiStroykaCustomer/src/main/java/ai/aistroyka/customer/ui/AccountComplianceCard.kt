package ai.aistroyka.customer.ui

import ai.aistroyka.customer.CustomerViewModel
import ai.aistroyka.customer.R
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.testTagsAsResourceId

@OptIn(ExperimentalComposeUiApi::class)
private fun Modifier.accountComplianceTag(tag: String): Modifier =
    semantics { testTagsAsResourceId = true }.testTag(tag)

@Composable
fun CustomerAccountComplianceCard(vm: CustomerViewModel, includeDelete: Boolean) {
    var confirmDelete by remember { mutableStateOf(false) }
    Column(verticalArrangement = Arrangement.spacedBy(V43.space2), modifier = Modifier.fillMaxWidth()) {
        TextButton(
            onClick = { vm.openPrivacyPolicy() },
            modifier = Modifier.fillMaxWidth().accountComplianceTag("pilot_account_privacy"),
        ) {
            Text(stringResource(R.string.account_privacy_policy), color = V43.yellow)
        }
        TextButton(
            onClick = { vm.openTerms() },
            modifier = Modifier.fillMaxWidth().accountComplianceTag("pilot_account_terms"),
        ) {
            Text(stringResource(R.string.account_terms), color = V43.yellow)
        }
        TextButton(
            onClick = { vm.openAccountDeletionInstructions() },
            modifier = Modifier.fillMaxWidth().accountComplianceTag("pilot_account_deletion_instructions"),
        ) {
            Text(stringResource(R.string.account_deletion_instructions), color = V43.yellow)
        }
        if (includeDelete) {
            TextButton(
                onClick = { confirmDelete = true },
                modifier = Modifier.fillMaxWidth().accountComplianceTag("pilot_account_delete"),
            ) {
                Text(stringResource(R.string.account_delete), color = V43.danger)
            }
        }
    }
    if (confirmDelete) {
        AlertDialog(
            onDismissRequest = { confirmDelete = false },
            title = { Text(stringResource(R.string.account_delete_title)) },
            text = { Text(stringResource(R.string.account_delete_body), style = MaterialTheme.typography.bodyMedium) },
            confirmButton = {
                TextButton(
                    onClick = {
                        confirmDelete = false
                        vm.deleteAccount()
                    },
                ) {
                    Text(stringResource(R.string.account_delete_action), color = V43.danger)
                }
            },
            dismissButton = {
                TextButton(onClick = { confirmDelete = false }) {
                    Text(stringResource(R.string.account_cancel))
                }
            },
        )
    }
}
