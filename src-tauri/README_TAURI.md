# Сборка под Rust / Tauri v2 (Deadbolt: The Asylum Shift)

Проект подготовлен к сборке десктопного приложения на **Rust + Tauri v2** с нативными модулями синтеза звука, многопоточных SIMD-расчётов, физикой **Rapier3D** и 3D-движком **Bevy 0.15**.

## Требования
1. **Node.js** 18+ (`npm install`)
2. **Rust toolchain** (`rustup` + `cargo`)
3. **Tauri CLI v2**:
   - Либо через Cargo: `cargo install tauri-cli --version "^2"`
   - Либо через npx: `npx @tauri-apps/cli@2`
4. Системные зависимости:
   - **Windows**: WebView2, MSVC Build Tools, Vulkan/DX12 драйвер.
   - **Linux**: `libwebkit2gtk-4.1-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, **`libasound2-dev`** (для ALSA/CPAL), **`pkg-config`**, драйверы Vulkan/Mesa.

## Подключённые Rust-модули и библиотеки (MIT / Apache-2.0)
- **`src-tauri/src/audio_dsp.rs`**: `fundsp` (`0.20`), `cpal` (`0.15`), `rodio` (`0.20`) — отдельный аудио-поток для процедурного синтеза гула коридоров, звука пилы врача, сердцебиения и SFX без блокировки UI.
- **`src-tauri/src/sim_math.rs`**: `rayon` (`1.10`), `nalgebra` (`0.33`), `ndarray` (`0.16`), `wide` (`0.7`) — многопоточный и SIMD (`f32x4`) расчёт сетки освещения и процедурной генерации шумовых текстур.
- **`src-tauri/src/physics_rapier.rs`**: `bevy_rapier3d` (`0.28`, `parallel`) — нативный симулятор твёрдых тел, коллизий захваченного предмета от первого лица, препятствий и пружинного подвеса.
- **`src-tauri/src/render_bevy.rs`**: `bevy` (`0.15`) + `bevy_pbr` / `bevy_core_pipeline` — PBR-рендер лечебницы, освещение, туман и управление Target FPS / V-Sync при показе HUD в WebView Tauri.

## Команды запуска и сборки
- **Режим разработки с горячим окном Tauri:**
  ```bash
  cargo tauri dev
  ```
- **Релизная сборка `.exe` / `.msi` / `.AppImage` / `.deb`:**
  ```bash
  cargo tauri build
  ```
  Перед сборкой Rust автоматически запустит `npm run build` и заберёт готовый бандл из `../dist`.

## Адаптация интерфейса под Tauri v2
- Окно настроено без системной рамки (`decorations: false`), со встроенной тёмной панелью заголовка `TauriTitleBar` (`32px`) и кнопками сворачивания, разворачивания, полноэкранного режима `[F11]` и закрытия.
- При переходе в полный экран (`F11` или кнопка в меню/настройках) верхняя панель автоматически скрывается, возвращая полный `100vh` обзор.
- Все игровые оверлеи (`GameHUD`, `DebugEditorOverlay`, `MainMenu`, модальные окна) автоматически учитывают высоту заголовка через CSS-переменную `--tauri-bar-h`.
- В браузере и Web-режиме мост `src/utils/tauriBridge.ts` автоматически переключается на Web Audio / WebGL2 и TS Swept-OBB физику.
