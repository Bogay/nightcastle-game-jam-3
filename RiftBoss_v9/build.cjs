const fs=require('fs'),read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'')
const bounds=JSON.parse(read('bounds.json')),data={},showcase={}
for(const [k,box] of Object.entries(bounds)){
 const ext=box.ext||'png'
 data[k]='data:image/'+ext+';base64,'+fs.readFileSync('assets/'+k+'.'+ext).toString('base64')
}
const songs=['stage3a.mp3','stage3b.mp3','change.mp3'].filter(f=>fs.existsSync('assets/'+f))
for(const file of ['frostAura.webp','infernoAura.webp','abyssAura.webp','opening.mp4','violet.mp4','frost.mp4','inferno.mp4','abyss.mp4',...songs]){
 showcase[file]=fs.readFileSync('assets/'+file).toString('base64')
}
const scripts=['vortex.js','music.js','projectile.js','throw-arm.js','wings.js','run.js']
const placeholder=scripts.map(f=>'<script src="'+f+'"></script>').join('')
let html=read('index.html').replace(/<script>window.RIFT_BOUNDS=.*?<\/script>/,'')
if(!html.includes(placeholder))throw new Error('missing game scripts')
html=html.replace(placeholder,()=>'<script>window.RIFT_BOUNDS='+JSON.stringify(bounds)+';window.RIFT_SONGS='+JSON.stringify(songs)+'</script>'+placeholder)
fs.writeFileSync('index.html',html)
fs.writeFileSync('../RiftBoss_v9.html',html.replace(placeholder,()=>'<script>window.RIFT_DATA='+JSON.stringify(data)+';window.RIFT_SHOWCASE='+JSON.stringify(showcase)+';\n'+scripts.map(read).join('\n;\n')+'</script>'))

