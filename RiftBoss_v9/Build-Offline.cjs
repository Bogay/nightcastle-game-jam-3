// Optional cross-platform build with Node.js 18+. No packages or network required.
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const root = __dirname
const read = file => fs.readFileSync(path.join(root,file))
const source = read('index.html').toString('utf8')
const head = source.slice(0,source.indexOf('<script src='))
const bounds = JSON.parse(head.match(/window[.]RIFT_BOUNDS=(\{.+?\});window[.]RIFT_SONGS=/)[1])
const scripts = [...source.matchAll(/<script src="([a-z0-9-]+[.]js)"><\/script>/g)].map(m=>m[1])
const media = ['opening.mp4','violet.mp4','frost.mp4','inferno.mp4','abyss.mp4',
  'frostAura.webp','infernoAura.webp','abyssAura.webp','stage3a.mp3','stage3b.mp3','change.mp3']
if(scripts.length!==6 || !scripts.includes('music.js')) throw Error('Expected the six V9 scripts')
const dest = fs.mkdtempSync(path.join(os.tmpdir(),'nightcastle-game-jam-3-'))
const output = path.join(dest,'V9.html')
const fd = fs.openSync(output,'wx',0o600)
const write = str => fs.writeFileSync(fd,str,'utf8')
let count=0
try{
  write(head+"<script>window.RIFT_DATA={};window.RIFT_SHOWCASE={};")
  for (const key of Object.keys(bounds)) {
    if(!/^\w+$/.test(key)) throw Error('Invalid asset name')
    const ext = bounds[key].ext || 'png'
    if (!['png','webp'].includes(ext)) throw Error('Unsupported image suffix')
    write("window.RIFT_DATA['"+key+"']='data:image/"+ext+";base64,")
    write(read('assets/'+key+'.'+ext).toString('base64'))
    write("';")
  }
  for (const file of media) {
    const asset = 'assets/'+file
    if(file.endsWith('.mp3')){
      const stat = fs.statSync(path.join(root,asset),{throwIfNoEntry:false})
      if(!stat || stat.size<32768 || stat.size>32000000){
        console.log('Using built-in soundtrack for '+file)
        continue
      }
      count++
    }
    write("window.RIFT_SHOWCASE['"+file+"']='")
    write(read(asset).toString('base64'))
    write("';")
  }
  write('</script>')
  for (const file of scripts) {
    write('<script>\r\n')
    write(read(file).toString('utf8').replace(/<\/script/gi,'<\\/script')+'\r\n')
    if(file==='music.js') write(';window.RiftMusic.setOnline(false);\r\n')
    write('</script>\r\n')
  }
  write('</html>\r\n')
}finally{
  fs.closeSync(fd)
}
console.log('Suno MP3 embedded: '+count+'/3. Open in your browser:\n'+output)
