# Android — AiStroyka Manager, Worker & Customer

Three app modules (iOS triad parity) and a shared library.

- **AiStroykaManager** — `:AiStroykaManager` — Manager app (`ai.aistroyka.manager`, `x-client: android_manager`).
- **AiStroykaWorker** — `:AiStroykaWorker` — Worker app (`ai.aistroyka.worker`, `x-client: android_worker`).
- **AiStroykaCustomer** — `:AiStroykaCustomer` — Customer portal app (`ai.aistroyka.customer`, `x-client: android_customer`).
- **shared** — `:shared` — Shared Kotlin/Android code (config, API client, DTOs).

Open the `android` folder in Android Studio. If Gradle wrapper is missing, run `gradle wrapper` from the project root or let Android Studio sync and download it.
