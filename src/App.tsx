import { useCallback, useEffect, useRef, useState } from 'react';
import { DebugEditorOverlay } from './components/DebugEditorOverlay';
import { EndScreen } from './components/EndScreen';
import { GameHUD } from './components/GameHUD';
import { MainMenu } from './components/MainMenu';
import { MapModal } from './components/MapModal';
import { NoteModal } from './components/NoteModal';
import { PauseMenuModal } from './components/PauseMenuModal';
import { SettingsModal } from './components/SettingsModal';
import { TauriTitleBar } from './components/TauriTitleBar';
import { TouchControls } from './components/TouchControls';
import { AudioEngine } from './game/audio/AudioEngine';
import { Horror3DEngine } from './game/core/Horror3DEngine';
import { INITIAL_HUD, loadSettings, SETTINGS_KEY } from './game/core/InitialHudState';
import { useDebugEditorHandlers } from './hooks/useDebugEditorHandlers';
import {
  exitDesktopApp,
  isFullscreenDesktop,
  isTauriRuntime,
  rustBevySetFramePacing,
  toggleFullscreenDesktop,
} from './utils/tauriBridge';
import type { DebugEditorState } from './types/editor';
import type {
  DeathCause,
  GameScreenState,
  GameSettings,
  HudSnapshot,
  InventoryItemId,
  NoteDocument,
  TouchInputState,
} from './types/game';

export default function App() {
  const [settings, setSettings] = useState<GameSettings>(loadSettings);
  const [screen, setScreen] = useState<GameScreenState>('MENU');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [activeNote, setActiveNote] = useState<NoteDocument | null>(null);
  const [endStats, setEndStats] = useState<{
    elapsedSeconds: number;
    deathCause: DeathCause;
    powerCut: boolean;
    planksBroken: number;
  }>({ elapsedSeconds: 0, deathCause: 'doctor', powerCut: false, planksBroken: 0 });
  const [sessionNonce, setSessionNonce] = useState(0);
  const [editorState, setEditorState] = useState<DebugEditorState | null>(null);
  const isTauri = isTauriRuntime();
  const [isFullscreen, setIsFullscreen] = useState(false);

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<Horror3DEngine | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);
  const latestHudRef = useRef<HudSnapshot>(INITIAL_HUD);
  latestHudRef.current = hud;

  if (!audioRef.current) {
    audioRef.current = new AudioEngine(settings);
  }

  const editorHandlers = useDebugEditorHandlers(engineRef, audioRef);
  const isMobilePreset = settings.uiPreset === 'mobile';
  const isPausedOverlay =
    screen !== 'PLAYING' || settingsOpen || activeNote !== null || mapOpen;

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    audioRef.current?.updateSettings(next);
    engineRef.current?.updateSettings(next);
    void rustBevySetFramePacing({ vsync: next.vsync, targetFps: next.targetFps });
  }, []);

  const handleUnlockAudio = useCallback(() => {
    audioRef.current?.unlockAndStartAmbient(screen === 'MENU');
  }, [screen]);

  const handleStartGame = useCallback(() => {
    audioRef.current?.unlockAndStartAmbient(false);
    audioRef.current?.setMenuMode(false);
    setActiveNote(null);
    setMapOpen(false);
    setSettingsOpen(false);
    setSessionNonce((n) => n + 1);
    setScreen('PLAYING');
  }, []);

  useEffect(() => {
    try {
      if (new URLSearchParams(window.location.search).get('autostart') === '1') {
        audioRef.current?.setMenuMode(false);
        setSessionNonce((n) => n + 1);
        setScreen('PLAYING');
      }
    } catch {
      // Ignore query parsing failure
    }
  }, []);

  useEffect(() => {
    if (screen === 'MENU') {
      audioRef.current?.setMenuMode(true);
      return;
    }
    const host = canvasHostRef.current;
    const audio = audioRef.current;
    if (!host || !audio) return;

    const engine = new Horror3DEngine(host, audio, settings, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onOpenNote: (note) => setActiveNote(note),
      onToggleMap: () => setMapOpen((prev) => !prev),
      onEditorStateChange: (state) => {
        if (state?.active) {
          setSettingsOpen(false);
          setMapOpen(false);
          setActiveNote(null);
          setScreen((prev) => (prev === 'PAUSED' ? 'PLAYING' : prev));
        }
        setEditorState(state);
      },
      onPlayerDied: (elapsedSeconds, cause) => {
        audioRef.current?.silenceGameplayLoops(0.04);
        setMapOpen(false);
        setEditorState(null);
        const snap = latestHudRef.current;
        setEndStats({
          elapsedSeconds,
          deathCause: cause,
          powerCut: snap.powerCut,
          planksBroken: 3 - snap.planksRemaining,
        });
        setScreen('DEAD');
      },
      onPlayerEscaped: (elapsedSeconds) => {
        audioRef.current?.silenceGameplayLoops(0.04);
        setMapOpen(false);
        setEditorState(null);
        setEndStats({
          elapsedSeconds,
          deathCause: 'doctor',
          powerCut: true,
          planksBroken: 3,
        });
        setScreen('ESCAPED');
      },
    });

    engineRef.current = engine;
    engine.init();

    return () => {
      setEditorState(null);
      engine.dispose();
      if (engineRef.current === engine) {
        engineRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionNonce, screen === 'MENU']);

  useEffect(() => {
    void rustBevySetFramePacing({ vsync: settings.vsync, targetFps: settings.targetFps });
    return () => {
      audioRef.current?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.setPaused(isPausedOverlay);
  }, [isPausedOverlay]);

  const handleToggleFullscreen = useCallback(() => {
    void toggleFullscreenDesktop().then(setIsFullscreen);
  }, []);

  const handleExitApp = useCallback(() => {
    void exitDesktopApp();
  }, []);

  useEffect(() => {
    const showBar = isTauri && !isFullscreen;
    document.documentElement.style.setProperty('--tauri-bar-h', showBar ? '32px' : '0px');
  }, [isTauri, isFullscreen]);

  useEffect(() => {
    void isFullscreenDesktop().then(setIsFullscreen);
    const onFsChange = () => void isFullscreenDesktop().then(setIsFullscreen);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'F11') {
        e.preventDefault();
        handleToggleFullscreen();
        return;
      }
      if (e.code !== 'Escape') return;
      if (mapOpen) {
        setMapOpen(false);
        return;
      }
      if (activeNote) {
        setActiveNote(null);
        return;
      }
      if (settingsOpen) {
        setSettingsOpen(false);
        return;
      }
      if (engineRef.current?.isDebugEditorActive()) {
        engineRef.current.toggleDebugEditor(false);
        return;
      }
      if (screen === 'PLAYING') setScreen('PAUSED');
      else if (screen === 'PAUSED') setScreen('PLAYING');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, settingsOpen, activeNote, mapOpen, handleToggleFullscreen]);

  const blurHudButton = () => {
    const el = document.activeElement;
    if (el instanceof HTMLButtonElement) el.blur();
  };

  const handleTouchInput = useCallback((partial: Partial<TouchInputState>) => {
    engineRef.current?.setTouchInput(partial);
  }, []);
  const handleLookDelta = useCallback((dx: number, dy: number) => {
    engineRef.current?.applyLookDelta(dx, dy);
  }, []);
  const handleToggleFlashlight = useCallback(() => {
    blurHudButton();
    engineRef.current?.toggleFlashlight();
  }, []);
  const handleInteract = useCallback(() => {
    blurHudButton();
    engineRef.current?.triggerInteract();
  }, []);
  const handleGrabOrDrop = useCallback(() => {
    blurHudButton();
    engineRef.current?.triggerGrabOrDrop();
  }, []);
  const handleStowCarried = useCallback(() => {
    blurHudButton();
    engineRef.current?.triggerStowCarried();
  }, []);
  const handleSelectItem = useCallback((id: InventoryItemId | null) => {
    blurHudButton();
    engineRef.current?.selectInventoryItem(id);
  }, []);
  const handleSelectSlot = useCallback((index: number) => {
    blurHudButton();
    engineRef.current?.selectInventorySlot(index);
  }, []);
  const handleScrollInventory = useCallback((dir: 1 | -1) => {
    blurHudButton();
    engineRef.current?.cycleInventory(dir);
  }, []);
  const handleFightBack = useCallback(() => {
    blurHudButton();
    engineRef.current?.triggerFightBack();
  }, []);
  const handleToggleEyeVision = useCallback(() => {
    blurHudButton();
    engineRef.current?.toggleEyeVision();
  }, []);
  const handleToggleZoom = useCallback(() => {
    blurHudButton();
    engineRef.current?.toggleZoom();
  }, []);
  const handleToggleDoorLock = useCallback(() => {
    blurHudButton();
    engineRef.current?.toggleDoorLock();
  }, []);
  const handleOpenMap = useCallback(() => {
    blurHudButton();
    if (latestHudRef.current.hasMap) setMapOpen(true);
  }, []);
  const handleSelectNavTarget = useCallback((id: string | null) => {
    blurHudButton();
    engineRef.current?.setNavTarget(id);
  }, []);

  const handleOpenDebugEditor = useCallback(() => {
    setMapOpen(false);
    setActiveNote(null);
    setSettingsOpen(false);
    setScreen('PLAYING');
    engineRef.current?.toggleDebugEditor(true);
  }, []);

  const handleRestart = useCallback(() => {
    setActiveNote(null);
    setMapOpen(false);
    setSettingsOpen(false);
    if (engineRef.current?.isDebugEditorActive()) {
      engineRef.current.toggleDebugEditor(false);
    }
    engineRef.current?.resetGame();
    setScreen('PLAYING');
  }, []);

  const handleReturnMenu = useCallback(() => {
    setActiveNote(null);
    setMapOpen(false);
    setSettingsOpen(false);
    setEditorState(null);
    setScreen('MENU');
  }, []);

  return (
    <div
      onContextMenu={(e) => {
        if (isTauri && !(e.target as HTMLElement | null)?.closest('input, textarea')) {
          e.preventDefault();
        }
      }}
      className="relative h-full w-full overflow-hidden bg-[#050708] select-none"
    >
      <TauriTitleBar
        visible={isTauri}
        subtitle={
          screen === 'MENU'
            ? 'Корпус Б'
            : editorState?.active
              ? 'Редактор сцены F2'
              : hud.zoneName
        }
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
      />

      {screen === 'MENU' ? (
        <MainMenu
          settings={settings}
          onChangeSettings={handleSettingsChange}
          onStartGame={handleStartGame}
          onOpenSettingsModal={() => setSettingsOpen(true)}
          onUnlockAudio={handleUnlockAudio}
          isDesktop={isTauri}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          onExitApp={handleExitApp}
        />
      ) : (
        <>
          <div ref={canvasHostRef} className="relative h-full w-full" />

          {screen === 'PLAYING' && !activeNote && !mapOpen && editorState?.active && (
            <DebugEditorOverlay state={editorState} {...editorHandlers} />
          )}

          {screen === 'PLAYING' && !activeNote && !mapOpen && !editorState?.active && (
            <>
              <GameHUD
                hud={hud}
                uiPreset={settings.uiPreset}
                onPause={() => setScreen('PAUSED')}
                onOpenMap={handleOpenMap}
                onSelectNavTarget={handleSelectNavTarget}
                onSelectItem={handleSelectItem}
                onSelectSlot={handleSelectSlot}
                onScrollInventory={handleScrollInventory}
                onToggleEyeVision={handleToggleEyeVision}
                onToggleDoorLock={handleToggleDoorLock}
                onToggleFlashlight={handleToggleFlashlight}
                onToggleZoom={handleToggleZoom}
                onFightBack={handleFightBack}
                onInteract={handleInteract}
                onGrabOrDrop={handleGrabOrDrop}
                onStowCarried={handleStowCarried}
                onOpenDebugEditor={handleOpenDebugEditor}
              />
              {isMobilePreset &&
                !hud.wakeUpActive &&
                !hud.jumpscareActive &&
                !hud.electrocuteFlash &&
                hud.endingMode === 'none' && (
                  <TouchControls
                    hud={hud}
                    isPaused={isPausedOverlay}
                    onTouchInputChange={handleTouchInput}
                    onLookDelta={handleLookDelta}
                    onToggleFlashlight={handleToggleFlashlight}
                    onInteract={handleInteract}
                    onGrabOrDrop={handleGrabOrDrop}
                    onStowCarried={handleStowCarried}
                    onFightBack={handleFightBack}
                    onToggleEyeVision={handleToggleEyeVision}
                    onToggleZoom={handleToggleZoom}
                    onToggleDoorLock={handleToggleDoorLock}
                  />
                )}
            </>
          )}

          {activeNote && <NoteModal note={activeNote} onClose={() => setActiveNote(null)} />}

          {mapOpen && screen === 'PLAYING' && (
            <MapModal
              playerPos={hud.playerPos}
              activeTargetId={hud.navTarget?.id ?? null}
              basementUnlocked={hud.basementUnlocked}
              onSelectTarget={handleSelectNavTarget}
              onClose={() => setMapOpen(false)}
            />
          )}

          {screen === 'PAUSED' && !settingsOpen && (
            <PauseMenuModal
              zoneName={hud.zoneName}
              uiPreset={settings.uiPreset}
              isTauri={isTauri}
              onResume={() => setScreen('PLAYING')}
              onOpenDebugEditor={handleOpenDebugEditor}
              onOpenSettings={() => setSettingsOpen(true)}
              onRestart={handleRestart}
              onReturnMenu={handleReturnMenu}
              onExitApp={handleExitApp}
            />
          )}

          {(screen === 'DEAD' || screen === 'ESCAPED') && (
            <EndScreen
              outcome={screen}
              deathCause={endStats.deathCause}
              elapsedSeconds={endStats.elapsedSeconds}
              powerCut={endStats.powerCut}
              planksBroken={endStats.planksBroken}
              onRestart={handleRestart}
              onReturnMenu={handleReturnMenu}
            />
          )}
        </>
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setSettingsOpen(false)}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
        />
      )}
    </div>
  );
}
