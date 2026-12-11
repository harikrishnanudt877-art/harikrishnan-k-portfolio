import { useState } from 'react'
import { audioActive, initAudio, isMuted, sfx, toggleMute } from '../state/audio'

export default function SoundSwitch() {
  const [enabled, setEnabled] = useState(audioActive)
  function toggle() {
    initAudio()
    const next = !enabled
    if (isMuted() === next) toggleMute()
    setEnabled(next)
    if (next) { sfx.chapter(0); sfx.flyby() }
  }
  return <button className="sound-switch" aria-pressed={enabled} onClick={toggle}>{enabled ? 'Mute sound' : 'Enable sound'}</button>
}
