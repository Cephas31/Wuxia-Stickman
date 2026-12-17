import { GameSettings } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onEditControls: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  onUpdate,
  onEditControls,
  onClose,
}: SettingsModalProps) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]">
      <div className="relative w-full max-w-[490px] rounded-sm border border-[#c69d55]/85 bg-gradient-to-b from-[#171d23]/97 via-[#12171c]/97 to-[#0d1115]/97 p-6 text-[#f2e4c2] shadow-[0_20px_50px_rgba(0,0,0,0.85)]">
        <div className="mb-4 flex items-center justify-between border-b border-[#c69d55]/30 pb-3">
          <h2 className="font-display text-xl font-bold tracking-wide text-[#f6d98e]">
            Combat Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium text-[#cbba96] hover:text-white cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="space-y-3.5 text-sm">
          <div className="grid grid-cols-2 gap-3">
            {[
              { key: 'soundEnabled', label: 'Sound Effects' },
              { key: 'musicEnabled', label: 'Battle Music' },
              { key: 'shakeEnabled', label: 'Camera Shake' },
              { key: 'vibrationEnabled', label: 'Vibration' },
              { key: 'lowPowerMode', label: 'Battery Saver (30 FPS)' },
            ].map((item) => {
              const checked = Boolean(settings[item.key as keyof GameSettings]);
              return (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-2 rounded-sm border border-[#b69254]/25 bg-[#1d2326] px-3 py-2 cursor-pointer"
                >
                  <span className="text-xs font-medium text-[#e9dbb9]">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      onUpdate({ [item.key]: e.target.checked } as Partial<GameSettings>)
                    }
                    className="h-4 w-4 accent-[#c69d55]"
                  />
                </label>
              );
            })}
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs text-[#d6c49d]">
              <span>Music Volume</span>
              <span className="font-mono-num">{Math.round(settings.musicLevel * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicLevel}
              onChange={(e) => onUpdate({ musicLevel: parseFloat(e.target.value) })}
              className="w-full accent-[#c69d55]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-[#d6c49d]">AI Difficulty</label>
              <select
                value={settings.difficulty}
                onChange={(e) => onUpdate({ difficulty: Number(e.target.value) })}
                className="w-full rounded-sm border border-[#b69254]/40 bg-[#1e2427] px-2.5 py-2 text-xs text-[#f2e4c2]"
              >
                <option value={0}>Easy</option>
                <option value={1}>Normal</option>
                <option value={2}>Hard</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#d6c49d]">Touch Controls</label>
              <select
                value={settings.showTouchControls}
                onChange={(e) =>
                  onUpdate({
                    showTouchControls: e.target.value as 'auto' | 'always' | 'off',
                  })
                }
                className="w-full rounded-sm border border-[#b69254]/40 bg-[#1e2427] px-2.5 py-2 text-xs text-[#f2e4c2]"
              >
                <option value="always">Always Show</option>
                <option value="auto">Touch Devices Only</option>
                <option value="off">Hidden</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs text-[#d6c49d]">
              <span>AI Aggression</span>
              <span className="font-mono-num">{Math.round(settings.aggression * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={1.0}
              step={0.05}
              value={settings.aggression}
              onChange={(e) => onUpdate({ aggression: parseFloat(e.target.value) })}
              className="w-full accent-[#c69d55]"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs text-[#d6c49d]">
              <span>Touch Control Size</span>
              <span className="font-mono-num">{Math.round(settings.controlScale * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.25}
              step={0.05}
              value={settings.controlScale}
              onChange={(e) => onUpdate({ controlScale: parseFloat(e.target.value) })}
              className="w-full accent-[#c69d55]"
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onEditControls}
              className="wuxia-hex-btn flex-1 border border-[#c69d55]/65 bg-gradient-to-b from-[#232b34] to-[#13181e] px-4 py-2.5 text-xs font-semibold text-[#f0dfb8] hover:from-[#2d3844] hover:to-[#192028] transition-all whitespace-nowrap cursor-pointer"
            >
              Reposition Touch Controls
            </button>
            <button
              type="button"
              onClick={onClose}
              className="wuxia-blade-btn flex-1 bg-gradient-to-r from-[#8b1815] via-[#cc2b1e] to-[#e5641b] px-4 py-2.5 text-xs font-semibold text-[#fff6dc] ring-1 ring-[#ffcf6e]/75 hover:brightness-110 transition-all whitespace-nowrap cursor-pointer"
            >
              Save and Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
