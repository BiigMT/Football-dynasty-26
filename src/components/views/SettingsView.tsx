import { LogOut, Save, Trash2 } from 'lucide-react';
import { formatDateShort } from '../../engine/storage';
import type { CameraMode, GraphicsSettings, SaveSlotMeta } from '../../types/game';
import { ClubCrest } from '../ClubCrest';

interface SettingsViewProps {
  settings: GraphicsSettings;
  saveSlots: (SaveSlotMeta | null)[];
  activeSlotIndex: number;
  onUpdateSettings: (next: GraphicsSettings) => void;
  onSaveSlot: (slotIndex: number) => void;
  onLoadSlot: (slotIndex: number) => void;
  onDeleteSlot: (slotIndex: number) => void;
  onReturnToMenu: () => void;
}

const CAMERAS: { id: CameraMode; label: string }[] = [
  { id: 'broadcast', label: 'Broadcast' },
  { id: 'tele', label: 'Tele Broadcast' },
  { id: 'tactical', label: 'Tactical' },
  { id: 'dynamic', label: 'Dynamic' },
  { id: 'sideline', label: 'Sideline' },
  { id: 'goal', label: 'Goal End' },
];

export function SettingsView({
  settings,
  saveSlots,
  activeSlotIndex,
  onUpdateSettings,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
  onReturnToMenu,
}: SettingsViewProps) {
  const applyPreset = (preset: GraphicsSettings['preset']) => {
    onUpdateSettings({
      ...settings,
      preset,
      resolutionScale: preset === 'Low' ? 0.8 : preset === 'Ultra' ? 1.25 : 1,
      crowdQuality: preset === 'Low' ? 'Low' : preset === 'Medium' ? 'Medium' : 'High',
      shadowQuality: preset === 'Low' ? 'Off' : preset === 'Medium' ? 'Low' : preset === 'High' ? 'Medium' : 'High',
      grassQuality: preset === 'Low' ? 'Standard' : 'High',
      animationQuality: preset === 'Low' ? 'Standard' : 'High',
      stadiumDetail: preset === 'Low' ? 'Standard' : 'High',
      targetFps: preset === 'Low' ? 30 : 60,
    });
  };

  return (
    <div className="space-y-2.5 max-w-5xl mx-auto">
      <section className="grid grid-cols-1 lg:grid-cols-2 bg-[#0C1017] border border-white/10 rounded-[2px] divide-y lg:divide-y-0 lg:divide-x divide-white/10">
        {/* Graphics */}
        <div className="p-2.5 sm:p-3 space-y-2 text-sm">
          <h2 className="font-display italic text-xl font-extrabold uppercase tracking-wider text-white border-b border-white/10 pb-2">
            3D Match Graphics
          </h2>

          <label className="flex items-center justify-between gap-2.5">
            <span className="text-slate-300 text-xs sm:text-sm">Quality Preset</span>
            <select
              value={settings.preset}
              onChange={(e) => applyPreset(e.target.value as GraphicsSettings['preset'])}
              className="fd-input px-3 py-1.5 text-xs sm:text-sm"
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Ultra">Ultra</option>
            </select>
          </label>

          <label className="flex flex-col gap-0.5">
            <div className="flex justify-between text-xs text-slate-300">
              <span>Resolution Scale</span>
              <span className="font-mono-num text-[#14D392] font-semibold">
                {Math.round(settings.resolutionScale * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.5}
              step={0.05}
              value={settings.resolutionScale}
              onChange={(e) => onUpdateSettings({ ...settings, resolutionScale: Number(e.target.value) })}
            />
          </label>

          <label className="flex items-center justify-between gap-2.5">
            <span className="text-slate-300 text-xs sm:text-sm">Crowd Quality</span>
            <select
              value={settings.crowdQuality}
              onChange={(e) =>
                onUpdateSettings({ ...settings, crowdQuality: e.target.value as GraphicsSettings['crowdQuality'] })
              }
              className="fd-input px-3 py-1.5 text-xs sm:text-sm"
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>
          </label>

          <label className="flex items-center justify-between gap-2.5">
            <span className="text-slate-300 text-xs sm:text-sm">Shadow Quality</span>
            <select
              value={settings.shadowQuality}
              onChange={(e) =>
                onUpdateSettings({ ...settings, shadowQuality: e.target.value as GraphicsSettings['shadowQuality'] })
              }
              className="fd-input px-3 py-1.5 text-xs sm:text-sm"
            >
              <option value="Off">Off</option>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>
          </label>

          <label className="flex items-center justify-between gap-2.5">
            <span className="text-slate-300 text-xs sm:text-sm">Grass Detail</span>
            <select
              value={settings.grassQuality}
              onChange={(e) =>
                onUpdateSettings({ ...settings, grassQuality: e.target.value as GraphicsSettings['grassQuality'] })
              }
              className="fd-input px-3 py-1.5 text-xs sm:text-sm"
            >
              <option value="Standard">Standard</option>
              <option value="High">High</option>
            </select>
          </label>

          <label className="flex items-center justify-between gap-2.5">
            <span className="text-slate-300 text-xs sm:text-sm">Animation Detail</span>
            <select
              value={settings.animationQuality}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  animationQuality: e.target.value as GraphicsSettings['animationQuality'],
                })
              }
              className="fd-input px-3 py-1.5 text-xs sm:text-sm"
            >
              <option value="Standard">Standard</option>
              <option value="High">High</option>
            </select>
          </label>

          <label className="flex items-center justify-between gap-2.5">
            <span className="text-slate-300 text-xs sm:text-sm">Stadium Detail</span>
            <select
              value={settings.stadiumDetail}
              onChange={(e) =>
                onUpdateSettings({ ...settings, stadiumDetail: e.target.value as GraphicsSettings['stadiumDetail'] })
              }
              className="fd-input px-3 py-1.5 text-xs sm:text-sm"
            >
              <option value="Standard">Standard</option>
              <option value="High">High</option>
            </select>
          </label>

          <label className="flex items-center justify-between gap-2.5">
            <span className="text-slate-300 text-xs sm:text-sm">Target Frame Rate</span>
            <select
              value={settings.targetFps}
              onChange={(e) => onUpdateSettings({ ...settings, targetFps: Number(e.target.value) as 30 | 60 })}
              className="fd-input px-3 py-1.5 text-xs sm:text-sm"
            >
              <option value={30}>30 FPS</option>
              <option value={60}>60 FPS</option>
            </select>
          </label>
        </div>

        {/* Audio & Preferences */}
        <div className="p-3 sm:p-4 space-y-2.5 text-sm flex flex-col justify-between">
          <div className="space-y-4">
            <h2 className="font-display italic text-xl font-extrabold uppercase tracking-wider text-white border-b border-white/10 pb-2">
              Audio &amp; Preferences
            </h2>

            <label className="flex items-center justify-between gap-2.5">
              <span className="text-slate-300 text-xs sm:text-sm">Mute All Audio</span>
              <input
                type="checkbox"
                checked={settings.muted}
                onChange={(e) => onUpdateSettings({ ...settings, muted: e.target.checked })}
                className="w-4 h-4 accent-[#10B981]"
              />
            </label>

            <label className="flex flex-col gap-0.5">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Master Volume</span>
                <span className="font-mono-num text-[#14D392] font-semibold">
                  {Math.round(settings.masterVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) => onUpdateSettings({ ...settings, masterVolume: Number(e.target.value) })}
              />
            </label>

            <label className="flex items-center justify-between gap-2.5">
              <span className="text-slate-300 text-xs sm:text-sm">Default Match Camera</span>
              <select
                value={settings.defaultCamera}
                onChange={(e) => onUpdateSettings({ ...settings, defaultCamera: e.target.value as CameraMode })}
                className="fd-input px-3 py-1.5 text-xs sm:text-sm"
              >
                {CAMERAS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center justify-between gap-2.5">
              <span className="text-slate-300 text-xs sm:text-sm">Autosave Career Progress</span>
              <input
                type="checkbox"
                checked={settings.autosave}
                onChange={(e) => onUpdateSettings({ ...settings, autosave: e.target.checked })}
                className="w-4 h-4 accent-[#10B981]"
              />
            </label>
          </div>

          <div className="pt-4 border-t border-white/10">
            <button
              type="button"
              onClick={onReturnToMenu}
              className="fd-btn-secondary w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs uppercase tracking-wider"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.75} />
              <span>Return to Main Menu</span>
            </button>
          </div>
        </div>
      </section>

      {/* Save Slots */}
      <section className="bg-[#0C1017] border border-white/10 rounded-[2px] overflow-hidden">
        <div className="px-5 py-3 bg-[#121722] border-b border-white/10">
          <h2 className="font-display italic text-xl font-extrabold uppercase tracking-wider text-white">
            Career Save Slots
          </h2>
        </div>
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          {saveSlots.map((slot, idx) => (
            <div
              key={idx}
              className={`p-4 rounded-[2px] border flex items-center justify-between gap-3 ${
                idx === activeSlotIndex ? 'bg-[#10B981]/10 border-[#10B981]/55' : 'bg-[#121722] border-white/10'
              }`}
            >
              {slot ? (
                <div className="flex items-center gap-3 min-w-0">
                  <ClubCrest
                    primary={slot.clubPrimaryColor}
                    secondary={slot.clubSecondaryColor}
                    shortName={slot.clubShortName}
                    size={36}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">
                      Slot {idx + 1} · {slot.clubName}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {slot.managerName} · {slot.seasonLabel} · {formatDateShort(slot.currentDate)}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-xs uppercase tracking-wider font-mono-num text-slate-500">
                  Slot {idx + 1} · Empty
                </div>
              )}

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onSaveSlot(idx)}
                  className="fd-btn-primary flex items-center gap-1 px-2.5 py-1.5 text-[11px] uppercase tracking-wider"
                >
                  <Save className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Save</span>
                </button>
                {slot && (
                  <>
                    <button
                      type="button"
                      onClick={() => onLoadSlot(idx)}
                      className="fd-btn-secondary px-2.5 py-1.5 text-[11px] uppercase tracking-wider"
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete slot ${idx + 1}`}
                      onClick={() => onDeleteSlot(idx)}
                      className="p-1.5 text-slate-400 hover:text-red-400"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
