import { expect, test } from '@playwright/test';
import sharp from 'sharp';

test('keeps the default player visible in the Heartroot landmark camera frame',async({page})=>{
  await page.goto('/?preview=city');
  const canvas=page.locator('#game-canvas canvas');
  await expect(canvas).toBeVisible();
  await expect(page.locator('#play-position')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-nexus-city-landmark-frame','true');
  const check=async()=>{
    // Use viewport coordinates here: Phaser's canvas backing buffer can
    // differ from its CSS size, while the player landmark ROI is defined in
    // the visible page viewport shared by desktop and mobile previews.
    const shot=await page.screenshot({animations:'disabled'});
    const image=sharp(shot);
    const {width,height}=await image.metadata();
    if(!width||!height)throw new Error('Canvas dimensions unavailable');
    // Landmark framing centers the whole tree rather than forcing the player
    // to the viewport midpoint. At the default spawn the avatar sits below
    // the frame centre; sample its grounded on-screen position instead.
    const landmarkFrame = await page.locator('html').getAttribute('data-nexus-city-landmark-frame') === 'true';
    const regionTop = landmarkFrame ? Math.floor(height/2)+90 : Math.floor(height/2)-100;
    const regionHeight = landmarkFrame ? 200 : 100;
    const region=await image.extract({
      left:Math.floor(width/2)-45,
      top:regionTop,
      width:90,
      height:regionHeight
    }).removeAlpha().raw().toBuffer();
    let playerAccentPixels=0;
    for(let i=0;i<region.length;i+=3){
      // The city lighting pass tints the player visor after palette
      // quantization. Match its violet hue with bounded RGB ranges rather than
      // an exact source color, while still requiring several visible pixels.
      const red=region[i]!,green=region[i+1]!,blue=region[i+2]!;
      const isAstrixViolet=blue-red>55&&blue-green>70&&blue>145&&red>65&&green>50;
      const isAstrixCyan=green>105&&blue>120&&blue-red>25&&red<165&&Math.abs(green-blue)<85;
      if(isAstrixViolet||isAstrixCyan)playerAccentPixels++;
    }
    return playerAccentPixels;
  };
  await expect.poll(check,{timeout:15000}).toBeGreaterThan(4);
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('astrix:play-move',{detail:'right'})));
  await expect.poll(check,{timeout:15000}).toBeGreaterThan(4);
});
