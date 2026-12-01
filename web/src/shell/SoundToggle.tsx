import { useSyncExternalStore } from 'react';
import { sound } from '../lotcheck/sound';

/** The header's sound button (spec 08 requirement 18.1): "Sound on" / "Sound off", remembered in localStorage. */
export function SoundToggle() {
  const on = useSyncExternalStore(
    (l) => sound.subscribe(l),
    () => sound.isOn(),
    () => false,
  );
  return (
    <button type="button" className="sound-toggle" aria-pressed={on} onClick={() => sound.setOn(!on)} data-testid="sound-toggle">
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
        <path d="M3 7h3l4-3v10l-4-3H3z" fill="currentColor" />
        {on ? <path d="M12.5 6.5a3.5 3.5 0 0 1 0 5M14.5 4.5a6.4 6.4 0 0 1 0 9" /> : <path d="M12.5 7l4 4M16.5 7l-4 4" />}
      </svg>
      <span>{on ? 'Sound on' : 'Sound off'}</span>
    </button>
  );
}
