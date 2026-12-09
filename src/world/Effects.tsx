import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Bloom, ChromaticAberration, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, ToneMappingMode } from 'postprocessing'
import { Vector2 } from 'three'
import { useStore } from '../state/store'
import { fx } from '../state/engine'

/** Cinematic grade: bloom, ACES tone-mapping, vignette, film grain, chromatic aberration (spikes on warp). */
export default function Effects() {
  const q = useStore((s) => s.quality)
  const offset = useMemo(() => new Vector2(0.0007, 0.0007), [])
  const ca = useRef<{ offset: Vector2 } | null>(null)
  useFrame(() => { if (ca.current) ca.current.offset.set(fx.ca, fx.ca) })
  if (q === 'off') return null
  if (q === 'low') {
    return (
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <Bloom intensity={0.9} luminanceThreshold={0.55} luminanceSmoothing={0.3} mipmapBlur levels={5} />
        <Vignette offset={0.25} darkness={0.7} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    )
  }
  return (
    <EffectComposer multisampling={4} enableNormalPass={false}>
      <Bloom intensity={1.25} luminanceThreshold={0.48} luminanceSmoothing={0.25} mipmapBlur levels={7} />
      <ChromaticAberration ref={ca as never} offset={offset} radialModulation modulationOffset={0.35} blendFunction={BlendFunction.NORMAL} />
      <Vignette offset={0.22} darkness={0.78} />
      <Noise opacity={0.04} blendFunction={BlendFunction.SOFT_LIGHT} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  )
}
