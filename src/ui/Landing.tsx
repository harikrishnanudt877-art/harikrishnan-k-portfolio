import SoundSwitch from './SoundSwitch'
import { profile, resumeFile } from '../data/content'

export default function Landing({ launch, cinematic, loading, failed }: { launch: () => void; cinematic: () => void; loading: boolean; failed: boolean }) {
  return (
    <main className="launch" data-nodrag>

      <header className="launch-nav">
        <div className="launch-brand"><b aria-hidden="true">HK<span>.</span></b><span>{profile.name}</span></div>
        <div className="flight-tools"><SoundSwitch /><a href={resumeFile} target="_blank" rel="noreferrer">Résumé ↗</a></div>
      </header>
      <section className="launch-copy">
        <p className="launch-label"><i /> Interactive portfolio</p>
        <h1>The AI <em>Universe</em><span>.</span></h1>

        <div className="launch-actions">
          <button disabled={loading} onClick={launch}><span aria-hidden="true">▷</span>{loading ? 'Loading world…' : failed ? 'Retry game' : 'Game Portfolio'}</button>
          <button onClick={cinematic}>Cinematic Portfolio <span aria-hidden="true">↗</span></button>
        </div>
        {failed && <p role="status">The 3D world could not start. The cinematic and classic profiles are available.</p>}
      </section>

    </main>
  )
}

