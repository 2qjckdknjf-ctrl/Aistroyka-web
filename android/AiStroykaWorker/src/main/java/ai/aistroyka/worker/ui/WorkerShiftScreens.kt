package ai.aistroyka.worker.ui

import ai.aistroyka.worker.R
import ai.aistroyka.worker.WorkerUiState
import ai.aistroyka.worker.WorkerViewModel
import android.Manifest
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Checkbox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.testTagsAsResourceId
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@androidx.compose.ui.ExperimentalComposeUiApi
private fun Modifier.pilotAutomatorTag(tag: String): Modifier =
    semantics { testTagsAsResourceId = true }.testTag(tag)

@OptIn(ExperimentalMaterial3Api::class, androidx.compose.ui.ExperimentalComposeUiApi::class)
@Composable
fun WorkerShiftStartSafetyScreen(vm: WorkerViewModel, state: WorkerUiState) {
    var helmet by remember { mutableStateOf(false) }
    var harness by remember { mutableStateOf(false) }
    var tools by remember { mutableStateOf(false) }
    var zone by remember { mutableStateOf(false) }
    var confirmed by remember { mutableStateOf(false) }
    val allRequired = helmet && harness && tools && zone && confirmed

    Scaffold(
        containerColor = V43.navy,
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.worker_shift_start_title)) },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = V43.elevated,
                    titleContentColor = V43.textPrimary,
                    actionIconContentColor = V43.yellow,
                ),
                navigationIcon = {
                    TextButton(onClick = { vm.cancelShiftFlow() }) {
                        Text(stringResource(R.string.action_back_home), color = V43.textSecondary)
                    }
                },
            )
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .padding(V43.screenX)
                .verticalScroll(rememberScrollState())
                .pilotAutomatorTag("pilot_worker_shift_start"),
            verticalArrangement = Arrangement.spacedBy(V43.space3),
        ) {
            Text(
                stringResource(R.string.worker_safety_title),
                style = MaterialTheme.typography.titleMedium,
                color = V43.textPrimary,
            )
            SafetyCheckRow(
                id = "helmet",
                title = stringResource(R.string.worker_safety_helmet),
                checked = helmet,
                onToggle = { helmet = !helmet },
            )
            SafetyCheckRow(
                id = "harness",
                title = stringResource(R.string.worker_safety_harness),
                checked = harness,
                onToggle = { harness = !harness },
            )
            SafetyCheckRow(
                id = "tools",
                title = stringResource(R.string.worker_safety_tools),
                checked = tools,
                onToggle = { tools = !tools },
            )
            SafetyCheckRow(
                id = "zone",
                title = stringResource(R.string.worker_safety_zone),
                checked = zone,
                onToggle = { zone = !zone },
            )
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .pilotAutomatorTag("pilot_worker_safety_confirm")
                    .clickable { confirmed = !confirmed },
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Checkbox(checked = confirmed, onCheckedChange = { confirmed = it })
                Text(stringResource(R.string.worker_safety_confirm), color = V43.textPrimary)
            }
            state.banner?.let { msg ->
                Text(msg, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
            }
            V43PrimaryButton(
                onClick = { vm.startShift() },
                enabled = allRequired && !state.busy,
                modifier = Modifier.pilotAutomatorTag("pilot_worker_start_shift"),
            ) {
                Text(stringResource(R.string.worker_start_shift))
            }
            Text(
                stringResource(R.string.worker_shift_privacy),
                style = MaterialTheme.typography.bodySmall,
                color = V43.textSecondary,
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class, androidx.compose.ui.ExperimentalComposeUiApi::class)
@Composable
fun WorkerShiftEndPhotoScreen(vm: WorkerViewModel, state: WorkerUiState) {
    val context = LocalContext.current
    var photoUri by remember { mutableStateOf<Uri?>(null) }
    var pendingCaptureUri by remember { mutableStateOf<Uri?>(null) }
    var localError by remember { mutableStateOf<String?>(null) }

    val takePicture = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        if (ok && pendingCaptureUri != null) {
            photoUri = pendingCaptureUri
            localError = null
        } else if (!ok) {
            localError = context.getString(R.string.worker_shift_end_photo_required)
        }
        pendingCaptureUri = null
    }

    fun launchCamera() {
        val uri = createShiftPhotoUri(context)
        pendingCaptureUri = uri
        localError = null
        try {
            takePicture.launch(uri)
        } catch (_: ActivityNotFoundException) {
            pendingCaptureUri = null
            localError = context.getString(R.string.worker_shift_end_camera_unavailable)
        } catch (_: SecurityException) {
            pendingCaptureUri = null
            localError = context.getString(R.string.worker_shift_end_camera_permission_required)
        }
    }

    val requestCameraPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) {
            launchCamera()
        } else {
            localError = context.getString(R.string.worker_shift_end_camera_permission_required)
        }
    }

    Scaffold(
        containerColor = V43.navy,
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.worker_shift_end_title)) },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = V43.elevated,
                    titleContentColor = V43.textPrimary,
                    actionIconContentColor = V43.yellow,
                ),
                navigationIcon = {
                    TextButton(
                        onClick = { vm.cancelShiftFlow() },
                        modifier = Modifier.pilotAutomatorTag("pilot_worker_shift_end_cancel"),
                    ) {
                        Text(stringResource(R.string.action_back_home), color = V43.textSecondary)
                    }
                },
            )
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .padding(V43.screenX)
                .verticalScroll(rememberScrollState())
                .pilotAutomatorTag("pilot_worker_shift_end"),
            verticalArrangement = Arrangement.spacedBy(V43.space3),
        ) {
            Text(
                stringResource(R.string.worker_shift_end_photo_required),
                style = MaterialTheme.typography.bodyMedium,
                color = V43.textSecondary,
            )
            Text(
                if (photoUri != null) {
                    stringResource(R.string.worker_shift_end_photo_ready)
                } else {
                    stringResource(R.string.worker_shift_end_photo_hint)
                },
                color = V43.textPrimary,
                modifier = if (photoUri != null) {
                    Modifier.pilotAutomatorTag("pilot_worker_shift_end_photo_preview")
                } else {
                    Modifier
                },
            )
            V43SecondaryButton(
                onClick = {
                    if (ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        launchCamera()
                    } else {
                        requestCameraPermission.launch(Manifest.permission.CAMERA)
                    }
                },
                modifier = Modifier.pilotAutomatorTag("pilot_worker_shift_end_take_photo"),
            ) {
                Text(
                    stringResource(
                        if (photoUri == null) R.string.worker_shift_end_take_photo
                        else R.string.worker_shift_end_retake_photo,
                    ),
                )
            }
            localError?.let {
                Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
            }
            state.banner?.let { msg ->
                Text(msg, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
            }
            V43PrimaryButton(
                onClick = {
                    if (photoUri == null) {
                        localError = context.getString(R.string.worker_shift_end_photo_required)
                        return@V43PrimaryButton
                    }
                    vm.endShift(endPhotoUri = photoUri.toString())
                },
                enabled = photoUri != null && !state.busy,
                modifier = Modifier.pilotAutomatorTag("pilot_worker_end_shift_confirm"),
            ) {
                Text(stringResource(R.string.worker_end_shift))
            }
        }
    }
}

@OptIn(androidx.compose.ui.ExperimentalComposeUiApi::class)
@Composable
private fun SafetyCheckRow(id: String, title: String, checked: Boolean, onToggle: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .pilotAutomatorTag("pilot_worker_safety_$id")
            .clickable(onClick = onToggle)
            .padding(vertical = V43.space2),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Checkbox(checked = checked, onCheckedChange = { onToggle() })
        Text(title, color = V43.textPrimary)
    }
}

private fun createShiftPhotoUri(context: Context): Uri {
    val dir = File(context.cacheDir, "shift-evidence").also { it.mkdirs() }
    val name = "end-${SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(Date())}.jpg"
    val file = File(dir, name)
    return FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
}
