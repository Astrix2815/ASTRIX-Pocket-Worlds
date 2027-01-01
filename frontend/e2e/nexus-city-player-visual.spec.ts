import { expect, test } from '@playwright/test';
import sharp from 'sharp';

test('keeps the default player visible at the projected camera center',async({page})=>{
  await page.goto('/?preview=city');
  const canvas=page.locator('#game-canvas canvas');
  await expect(canvas).toBeVisible();
  await expect(page.locator('#play-position')).toBeVisible();
  const check=async()=>{
    const shot=await canvas.screenshot();
    const image=sharp(shot);
    const {width,height}=await image.metadata();
    if(!width||!height)throw new Error('Canvas dimensions unavailable');
    const region=await image.extract({left:Math.floor(width/2)-45,top:Math.floor(height/2)-100,width:90,height:100})
      .removeAlpha().raw().toBuffer();
    let cyan=0;
    for(let i=0;i<region.length;i+=3){
      // Player cyan/violet accents are quantized through the shared 32-colour
      // palette before reaching the canvas. These are the palette's nearest
      // colours for #55c8e8 and #9b7bff respectively.
      const isQuantizedCyan=Math.abs(region[i]!-0x4c)<9&&Math.abs(region[i+1]!-0x78)<9&&Math.abs(region[i+2]!-0x47)<9;
      const isQuantizedViolet=Math.abs(region[i]!-0xd8)<9&&Math.abs(region[i+1]!-0xb4)<9&&Math.abs(region[i+2]!-0x54)<9;
      if(isQuantizedCyan||isQuantizedViolet)cyan++;
    }
    return cyan;
  };
  await expect.poll(check,{timeout:15000}).toBeGreaterThan(4);
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('astrix:play-move',{detail:'right'})));
  await expect.poll(check,{timeout:15000}).toBeGreaterThan(4);
});
