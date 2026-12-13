// Bundle local art, fonts and scripts into one file. No network or npm install.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const read = file=>readFileSync(file,'utf8');
const data = (file,mime)=>'data:'+mime+';base64,'+readFileSync(file).toString('base64');
const style = read('style.css').replace(/url\((assets\/\w+.ttf)\)/g,(_,file)=>'url('+data(file,'font/ttf')+')');
const engine = read('engine.js')+'\n'+read('atmosphere.js');
const city = data('assets/city.png','image/png');
const booth = data('design/shaft/booth.png','image/png');
const dark = data('design/shaft/dark.png','image/png');
const ui = read('game.js').replace("'design/shaft/'+(dark?'dark':'booth')+'.png'",()=>"(dark?'"+dark+"':'"+booth+"')");
const markup = read('index.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+style+'</style>')
  .replace(/  <link rel="preload".*\n/,'')
  .replace(/  <script defer.*\n/g,'')
  .replaceAll('assets/city.png',()=>city)
  .replaceAll('design/shaft/booth.png',()=>booth)
  .replace('</body>',()=>'<script>'+engine+'\n'+ui+'</script>\n</body>');
const license = [...new Set(['assets/OFL.txt','assets/condensed-OFL.txt'].map(read))].join('\n');
mkdirSync('dist',{recursive:true});
writeFileSync('dist/The-Last-Civilization.html',markup+'\n<!-- Barlow and Barlow Condensed\n'+license+'\n-->\n');
