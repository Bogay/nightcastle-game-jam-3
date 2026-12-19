// Development-only converter. Run with Node and sharp to refresh the four runtime sheets.
// Decode every composited frame (including WebP disposal and blending) before scaling.
// Leave the transparent frame borders intact so the hero and its trails share a pivot.
const path = require('node:path')
const fs = require('node:fs/promises')
const sharp = require('sharp')
const root = path.resolve(__dirname, '..')
const output = path.join(root, 'Assets/RiftGame/Resources/Rift/Motion')
const sources = {blue:'falcon', red:'lion', fox:'fox', cat:'tuxedo-dash'}
const columns = 7, rows = 8, width = 576, height = 324

async function bake(hero, filename) {
  const clip = sharp(path.join(root,'ArtSource/Dash',filename+'.webp'), {animated:true})
  const {pages,pageHeight,width:w,delay,hasAlpha} = await clip.metadata()
  if (!hasAlpha || pages !== rows*columns || pageHeight !== 540 || w !== 960 ||
      delay?.length !== pages || delay.some(ms => ms !== 40))
    throw new Error(filename + ' needs 56 transparent 960x540 frames at 25 fps')
  const data = await clip.ensureAlpha().raw().toBuffer()
  const frameSize = w * pageHeight * 4
  if (data.length !== frameSize*pages) throw new Error('Incomplete WebP decode for '+hero)
  const atlas = Buffer.alloc(columns*width*rows*height*4)
  for (let frame=0; frame<pages; frame++) {
    const input = data.subarray(frame*frameSize,(frame+1)*frameSize)
    const rgba = await sharp(input, {raw:{width:w,height:pageHeight,channels:4}})
      .resize(width,height).raw().toBuffer()
    const left = (frame%columns)*width, top = Math.floor(frame/columns)*height
    for (let y=0;y<height;y++)
      rgba.copy(atlas, ((top+y)*columns*width+left)*4, y*width*4, (y+1)*width*4)
  }
  const png = await sharp(atlas,{raw:{width:columns*width,height:rows*height,channels:4}}).png().toBuffer()
  await fs.writeFile(path.join(output,hero+'Dash.png'),png)
  console.log(filename+' -> '+hero+'Dash.png ('+pages+' frames, '+png.length+' bytes)')
}

async function main() {
  for (const [hero, filename] of Object.entries(sources)) await bake(hero, filename)
}
main().catch(error => { console.error(error);process.exitCode = 1 })
