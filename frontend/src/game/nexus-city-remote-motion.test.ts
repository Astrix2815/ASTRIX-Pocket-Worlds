import { describe, expect, it } from 'vitest';
import { shouldSnapNexusRemoteMotion } from './nexus-city-remote-motion';

describe('Nexus City remote movement',()=>{
  it('smooths nearby steps and snaps discontinuous updates across districts',()=>{
    expect(shouldSnapNexusRemoteMotion({x:65,y:65},{x:66,y:65})).toBe(false);
    expect(shouldSnapNexusRemoteMotion({x:65,y:65},{x:66,y:66})).toBe(false);
    expect(shouldSnapNexusRemoteMotion({x:65,y:65},{x:20,y:100})).toBe(true);
    expect(shouldSnapNexusRemoteMotion({x:20,y:100},{x:24,y:100})).toBe(true);
  });
});
