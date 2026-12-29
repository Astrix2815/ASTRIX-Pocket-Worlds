import { describe, expect, it } from 'vitest';
import { canDrawNexusCitySplineOnSurface, NEXUS_CITY_RIVER_ROUTE, NEXUS_CITY_SAND_ROUTES, sampleNexusCitySpline } from './nexus-city-spline-paths';

describe('Nexus City continuous display paths',()=>{
  it('shares fifteen stable logical road routes and one river route',()=>{
    expect(NEXUS_CITY_SAND_ROUTES).toHaveLength(15);
    expect(NEXUS_CITY_RIVER_ROUTE[0]).toEqual([8,94]);
    expect(NEXUS_CITY_RIVER_ROUTE[NEXUS_CITY_RIVER_ROUTE.length-1]).toEqual([118,94]);
    expect(NEXUS_CITY_SAND_ROUTES[0]?.[0]).toEqual([60,2]);
    const firstRoute=NEXUS_CITY_SAND_ROUTES[0]!;
    expect(firstRoute[firstRoute.length-1]).toEqual([60,118]);
  });
  it('samples smooth fractional Catmull–Rom curves with stable endpoints',()=>{
    const route=NEXUS_CITY_SAND_ROUTES[0]!;
    const samples=sampleNexusCitySpline(route,24);
    expect(samples).toHaveLength((route.length-1)*24+1);
    expect(samples[0]).toEqual({x:60,y:2});
    expect(samples[samples.length-1]).toEqual({x:60,y:118});
    expect(samples.some(point=>!Number.isInteger(point.x)||!Number.isInteger(point.y))).toBe(true);
    for(let index=1;index<samples.length;index+=1){
      const previous=samples[index-1]!,current=samples[index]!;
      const distance=Math.hypot(current.x-previous.x,current.y-previous.y);
      expect(distance).toBeGreaterThan(0);
      expect(distance).toBeLessThan(1.5);
    }
  });
  it('keeps road splines continuous across meadow and sand while protecting water and stone',()=>{
    expect(canDrawNexusCitySplineOnSurface('sand','grass')).toBe(true);
    expect(canDrawNexusCitySplineOnSurface('sand','sand')).toBe(true);
    expect(canDrawNexusCitySplineOnSurface('sand','water')).toBe(false);
    expect(canDrawNexusCitySplineOnSurface('sand','stone')).toBe(false);
    expect(canDrawNexusCitySplineOnSurface('sand',undefined)).toBe(false);
  });
  it('limits river highlights to water cells only',()=>{
    expect(canDrawNexusCitySplineOnSurface('water','water')).toBe(true);
    expect(canDrawNexusCitySplineOnSurface('water','sand')).toBe(false);
    expect(canDrawNexusCitySplineOnSurface('water','grass')).toBe(false);
    expect(canDrawNexusCitySplineOnSurface('water','stone')).toBe(false);
    expect(canDrawNexusCitySplineOnSurface('water',undefined)).toBe(false);
  });
  it('handles empty, single-point and short routes safely',()=>{
    expect(sampleNexusCitySpline([],12)).toEqual([]);
    expect(sampleNexusCitySpline([[4,7]],12)).toEqual([{x:4,y:7}]);
    expect(sampleNexusCitySpline([[0,0],[3,3]],12)).toHaveLength(13);
  });
});
