export type NexusCityUiIconKind='social'|'explore'|'cozy'|'event'|'birthday'|'festival';
type Pixel=[x:number,y:number,color:string];
const ICON_PIXELS:Readonly<Record<NexusCityUiIconKind,readonly Pixel[]>>={
  social:[
    [2,4,'#d99caf'],[4,2,'#f0b6d2'],[6,4,'#d99caf'],[8,4,'#d99caf'],
    [10,2,'#f0b6d2'],[12,4,'#d99caf'],[4,6,'#d99caf'],[6,6,'#f0b6d2'],
    [8,6,'#f0b6d2'],[10,6,'#d99caf'],[2,8,'#815b79'],[4,8,'#d99caf'],
    [6,8,'#d99caf'],[8,8,'#d99caf'],[10,8,'#d99caf'],[12,8,'#815b79'],
    [2,10,'#815b79'],[4,10,'#815b79'],[10,10,'#815b79'],[12,10,'#815b79']
  ],
  explore:[
    [6,0,'#8acfd0'],[8,0,'#8acfd0'],[4,2,'#9b7bff'],[6,2,'#c5b3ff'],
    [8,2,'#c5b3ff'],[10,2,'#65b7c8'],[2,4,'#65b7c8'],[4,4,'#9b7bff'],
    [6,4,'#f0dfba'],[8,4,'#f0dfba'],[10,4,'#65b7c8'],[12,4,'#65b7c8'],
    [4,6,'#9b7bff'],[6,6,'#e5c47a'],[8,6,'#e5c47a'],[10,6,'#65b7c8'],
    [6,8,'#9b7bff'],[8,8,'#65b7c8'],[4,10,'#9b7bff'],[6,10,'#9b7bff'],
    [8,10,'#65b7c8'],[10,10,'#65b7c8'],[6,12,'#8acfd0'],[8,12,'#8acfd0']
  ],
  cozy:[
    [6,0,'#9b7bff'],[8,0,'#9b7bff'],[4,2,'#9b7bff'],[6,2,'#c5b3ff'],
    [8,2,'#c5b3ff'],[10,2,'#9b7bff'],[2,4,'#815b79'],[4,4,'#815b79'],
    [6,4,'#815b79'],[8,4,'#815b79'],[10,4,'#815b79'],[12,4,'#815b79'],
    [4,6,'#d5bf9a'],[6,6,'#d5bf9a'],[8,6,'#d5bf9a'],[10,6,'#d5bf9a'],
    [4,8,'#d5bf9a'],[6,8,'#8acfd0'],[8,8,'#8acfd0'],[10,8,'#d5bf9a'],
    [4,10,'#d5bf9a'],[6,10,'#815b79'],[8,10,'#815b79'],[10,10,'#d5bf9a'],
    [4,12,'#815b79'],[6,12,'#815b79'],[8,12,'#815b79'],[10,12,'#815b79']
  ],
  event:[
    [6,0,'#e5c47a'],[8,0,'#e5c47a'],[6,2,'#e5c47a'],[8,2,'#e5c47a'],
    [4,4,'#9b7bff'],[6,4,'#c5b3ff'],[8,4,'#c5b3ff'],[10,4,'#9b7bff'],
    [4,6,'#9b7bff'],[6,6,'#f0dfba'],[8,6,'#f0dfba'],[10,6,'#9b7bff'],
    [4,8,'#9b7bff'],[6,8,'#e5c47a'],[8,8,'#e5c47a'],[10,8,'#9b7bff'],
    [4,10,'#9b7bff'],[6,10,'#f0dfba'],[8,10,'#f0dfba'],[10,10,'#9b7bff'],
    [6,12,'#9b7bff'],[8,12,'#9b7bff'],[6,14,'#e5c47a'],[8,14,'#e5c47a']
  ],
  birthday:[
    [4,0,'#f0b6d2'],[10,0,'#f0b6d2'],[4,2,'#e5c47a'],[10,2,'#e5c47a'],
    [4,4,'#e5c47a'],[10,4,'#e5c47a'],[2,6,'#d99caf'],[4,6,'#f0b6d2'],
    [6,6,'#f0b6d2'],[8,6,'#f0b6d2'],[10,6,'#f0b6d2'],[12,6,'#d99caf'],
    [2,8,'#d99caf'],[4,8,'#f0dfba'],[6,8,'#f0dfba'],[8,8,'#f0dfba'],
    [10,8,'#f0dfba'],[12,8,'#d99caf'],[2,10,'#9b7bff'],[4,10,'#9b7bff'],
    [6,10,'#9b7bff'],[8,10,'#9b7bff'],[10,10,'#9b7bff'],[12,10,'#9b7bff'],
    [4,12,'#9b7bff'],[6,12,'#9b7bff'],[8,12,'#9b7bff'],[10,12,'#9b7bff']
  ],
  festival:[
    [6,0,'#e5c47a'],[8,0,'#e5c47a'],[4,2,'#e5c47a'],[10,2,'#e5c47a'],
    [2,4,'#8acfd0'],[4,4,'#e5c47a'],[6,4,'#f0dfba'],[8,4,'#f0dfba'],
    [10,4,'#e5c47a'],[12,4,'#8acfd0'],[4,6,'#8acfd0'],[6,6,'#f0dfba'],
    [8,6,'#f0dfba'],[10,6,'#8acfd0'],[4,8,'#8acfd0'],[6,8,'#e5c47a'],
    [8,8,'#e5c47a'],[10,8,'#8acfd0'],[6,10,'#9b7bff'],[8,10,'#9b7bff'],
    [6,12,'#9b7bff'],[8,12,'#9b7bff'],[4,14,'#e5c47a'],[10,14,'#e5c47a']
  ]
};
const SVG_NS='http://www.w3.org/2000/svg';
export function createNexusCityUiIcon(kind:NexusCityUiIconKind,doc:Document=document):SVGSVGElement{
  const svg=doc.createElementNS(SVG_NS,'svg');
  svg.setAttribute('viewBox','0 0 16 16');
  svg.setAttribute('width','16');
  svg.setAttribute('height','16');
  svg.setAttribute('class','nexus-city-ui-pixel-icon');
  svg.setAttribute('shape-rendering','crispEdges');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('focusable','false');
  svg.dataset.nexusCityArtIcon=kind;
  for(const [x,y,color] of ICON_PIXELS[kind]){
    const rect=doc.createElementNS(SVG_NS,'rect');
    rect.setAttribute('x',String(x));rect.setAttribute('y',String(y));
    rect.setAttribute('width','2');rect.setAttribute('height','2');rect.setAttribute('fill',color);
    svg.append(rect);
  }
  return svg;
}
