import sharp from 'sharp';
const input='assets/images/originals/hero.png';
const {width,height}=await sharp(input).metadata();
const cropWidth=Math.round(height*.55);
await sharp(input).extract({left:Math.round((width-cropWidth)*.8),top:0,width:cropWidth,height}).resize({width:780}).webp({quality:86}).toFile('static/assets/images/hero-mobile.webp');
