import { describe, expect, it } from 'vitest';
import { NEXUS_ISO_ACTOR_FRAME_INDICES, extrudeIsoActorFrame } from '../../scripts/npc-iso-extrusion.mjs';

describe('Nexus 2.5D actor-frame extrusion',()=>{
  it('adds a lower-right side plane without changing the front face or foot pivot',()=>{
    const width=12,height=12,footPivot=10;
    const source=new Uint8Array(width*height*4);
    for(let y=2;y<=9;y++)for(let x=3;x<=7;x++){
      const p=(y*width+x)*4;
      source[p]=204;source[p+1]=168;source[p+2]=124;source[p+3]=255;
    }
    const result=extrudeIsoActorFrame(source,width,height,footPivot);
    const front=(4*width+5)*4;
    expect(result.slice(front,front+4)).toEqual(source.slice(front,front+4));
    const sideNear=(5*width+8)*4;
    const sideFar=(6*width+9)*4;
    expect(result[sideNear+3]).toBe(255);
    expect(result[sideFar+3]).toBe(255);
    expect(result[sideNear]).toBeLessThan(source[front]);
    expect(result[sideNear+1]).toBeLessThan(source[front+1]);
    expect(result[sideFar+3]).toBe(255);
    for(let y=footPivot;y<height;y++)for(let x=0;x<width;x++){
      expect(result[(y*width+x)*4+3]).toBe(0);
    }
  });

  it('extrudes only full-body/direction/action slots, never portrait or detail slots',()=>{
    expect(NEXUS_ISO_ACTOR_FRAME_INDICES).toEqual([0,1,2,3,4,5,14,15,16,17,18,19,20,21]);
    expect(NEXUS_ISO_ACTOR_FRAME_INDICES).not.toContain(6);
    expect(NEXUS_ISO_ACTOR_FRAME_INDICES).not.toContain(13);
    expect(NEXUS_ISO_ACTOR_FRAME_INDICES).not.toContain(22);
    expect(NEXUS_ISO_ACTOR_FRAME_INDICES).not.toContain(25);
    expect(()=>extrudeIsoActorFrame(new Uint8Array(3),8,8,7)).toThrow();
    expect(()=>extrudeIsoActorFrame(new Uint8Array(8*8*4),8,8,8)).toThrow();
  });
});
