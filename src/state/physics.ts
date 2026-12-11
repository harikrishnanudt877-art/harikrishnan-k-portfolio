import RAPIER from '@dimforge/rapier3d-compat'
export const physicsReady = RAPIER.init().then(() => RAPIER)
