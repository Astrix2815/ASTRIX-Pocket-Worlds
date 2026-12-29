import {describe,expect,it} from 'vitest';
import {createNexusCityUiIcon} from './nexus-city-ui-icons';

interface TestNode {
  tagName:string;
  attributes:Record<string,string>;
  dataset:Record<string,string>;
  children:TestNode[];
  setAttribute(name:string,value:string):void;
  getAttribute(name:string):string|null;
  append(child:TestNode):void;
}
function makeTestDocument():Document{
  return {
    createElementNS:(_namespace:string,tagName:string)=>{
      const node:TestNode={
        tagName,attributes:{},dataset:{},children:[],
        setAttribute(name,value){this.attributes[name]=value;},
        getAttribute(name){return this.attributes[name]??null;},
        append(child){this.children.push(child);}
      };
      return node as unknown as SVGElement;
    }
  } as unknown as Document;
}
describe('Nexus City pixel UI art',()=>{
  it('draws distinct 16×16 crisp-edge icons for all activity and calendar categories',()=>{
    const kinds=['social','explore','cozy','event','birthday','festival'] as const;
    const signatures:string[]=[];
    for(const kind of kinds){
      const icon=createNexusCityUiIcon(kind,makeTestDocument());
      const node=icon as unknown as TestNode;
      expect(node.getAttribute('viewBox')).toBe('0 0 16 16');
      expect(node.getAttribute('shape-rendering')).toBe('crispEdges');
      expect(node.getAttribute('aria-hidden')).toBe('true');
      expect(node.dataset.nexusCityArtIcon).toBe(kind);
      const rects=node.children;
      expect(rects.length,kind).toBeGreaterThan(10);
      for(const rect of rects){
        for(const key of ['x','y','width','height']){
          expect(Number(rect.getAttribute(key))%2,kind+' '+key).toBe(0);
        }
        expect(rect.getAttribute('fill')).toMatch(/^#[0-9a-f]{6}$/i);
      }
      signatures.push(rects.map(rect=>[rect.getAttribute('x'),rect.getAttribute('y'),rect.getAttribute('fill')].join(':')).join('|'));
    }
    expect(new Set(signatures).size).toBe(kinds.length);
  });
});
