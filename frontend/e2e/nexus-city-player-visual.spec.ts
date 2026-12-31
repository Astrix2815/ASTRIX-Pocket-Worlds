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
      // The player art quantizes its cyan accent to the shared pixel palette (#65adb4).
      const isCyan=Math.abs(region[i]!-0x65)<9&&Math.abs(region[i+1]!-0xad)<9&&Math.abs(region[i+2]!-0xb4)<9;
      const isAstrixViolet=Math.abs(region[i]!-0x9b)<9&&Math.abs(region[i+1]!-0x7b)<9&&Math.abs(region[i+2]!-0xff)<9;
      if(isCyan||isAstrixViolet)cyan++;
    }
    return cyan;
  };
  await expect.poll(check,{timeout:15000}).toBeGreaterThan(4);
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('astrix:play-move',{detail:'right'})));
  await expect.poll(check,{timeout:15000}).toBeGreaterThan(4);
});
