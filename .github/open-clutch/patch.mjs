import fs from 'node:fs';
import path from 'node:path';
const root=process.argv[2]||'source';
const file=(p)=>path.join(root,p);
const read=p=>fs.readFileSync(file(p),'utf8');
const write=(p,s)=>fs.writeFileSync(file(p),s);
function replace(s,a,b){if(!s.includes(a))throw new Error('Missing source anchor: '+a);return s.replace(a,b);}
const clubs=JSON.parse(fs.readFileSync(new URL('./clubs.json',import.meta.url),'utf8'));
const countryNames={"Qatar":"Catar","Netherlands":"Países Bajos","England":"Inglaterra","Iran":"Irán","United States":"Estados Unidos","Wales":"Gales","Saudi Arabia":"Arabia Saudí","Mexico":"México","Poland":"Polonia","France":"Francia","Denmark":"Dinamarca","Tunisia":"Túnez","Spain":"España","Costa Rica":"Costa Rica","Germany":"Alemania","Japan":"Japón","Belgium":"Bélgica","Canada":"Canadá","Morocco":"Marruecos","Croatia":"Croacia","Brazil":"Brasil","Serbia":"Serbia","Switzerland":"Suiza","Cameroon":"Camerún","Portugal":"Portugal","Ghana":"Ghana","Uruguay":"Uruguay","South Korea":"Corea del Sur","Korea Republic":"Corea del Sur","South Africa":"Sudáfrica","Côte d’Ivoire":"Costa de Marfil","Ivory Coast":"Costa de Marfil","Egypt":"Egipto","Algeria":"Argelia","Cape Verde":"Cabo Verde","Cabo Verde":"Cabo Verde","DR Congo":"RD del Congo","Congo DR":"RD del Congo","Iraq":"Irak","Jordan":"Jordania","Uzbekistan":"Uzbekistán","New Zealand":"Nueva Zelanda","Haiti":"Haití","Panama":"Panamá","Austria":"Austria","Bosnia and Herzegovina":"Bosnia y Herzegovina","Czech Republic":"Chequia","Norway":"Noruega","Scotland":"Escocia","Sweden":"Suecia","Turkey":"Turquía","Italy":"Italia","Ukraine":"Ucrania","Indonesia":"Indonesia","Jamaica":"Jamaica","Australia":"Australia"};
let n=read('src/sim/nations.ts');
for(const [a,b] of Object.entries(countryNames))n=n.replaceAll("name: '"+a+"'","name: '"+b+"'");
n=replace(n,'export function nationByCode(code: string | undefined): TeamIdentity | undefined {','export const CLUBS: TeamIdentity[] = '+JSON.stringify(clubs.map(({badge,...c})=>c),null,2)+';\nexport const ALL_TEAMS: TeamIdentity[] = [...NATIONS, ...CLUBS];\nexport const TEAM_REGIONS = [...REGIONS, ...new Set(CLUBS.map(c=>c.region!))];\n\nexport function nationByCode(code: string | undefined): TeamIdentity | undefined {');
n=replace(n,'return NATIONS.find((n) => n.short === code);','return ALL_TEAMS.find((n) => n.short === code);');
write('src/sim/nations.ts',n);
const badgeDir=file('public/assets/club-badges');fs.mkdirSync(badgeDir,{recursive:true});
for(const c of clubs){const svg='<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><path d="M12 9H88V52Q88 82 50 96Q12 82 12 52Z" fill="'+c.primary+'" stroke="#b3b3b3" stroke-width="3"/><path d="M18 16H82V48H18Z" fill="'+c.secondary+'"/><rect x="14" y="36" width="72" height="28" rx="4" fill="#17233b"/><text x="50" y="55" font-size="21" font-family="sans-serif" font-weight="bold" fill="#fff" text-anchor="middle">'+c.badge+'</text></svg>';fs.writeFileSync(path.join(badgeDir,c.badge.toLowerCase()+'.svg'),svg);}
let ui=read('src/ui/ui.ts');
ui=replace(ui,"import { NATIONS, REGIONS, nationByCode }","import { NATIONS, ALL_TEAMS, TEAM_REGIONS, nationByCode }");
ui=replace(ui,"['All', ...REGIONS]","['All', ...TEAM_REGIONS]");
ui=replace(ui,'const list = NATIONS.filter(','const list = ALL_TEAMS.filter(');
ui=replace(ui,'NATIONS[Math.floor(Math.random() * NATIONS.length)].short','ALL_TEAMS[Math.floor(Math.random() * ALL_TEAMS.length)].short');
ui=replace(ui,'<h2>Choose teams</h2>','<h2>Elegir equipos</h2><p class="desc">54 selecciones y '+clubs.length+' clubes · Escudos y equipaciones genéricos · Jugadores ficticios</p>');
// Keep the full set of match controls, screens and settings; no gameplay code replaced.
write('src/ui/ui.ts',ui);
let game=read('src/game/game.ts');
game=replace(game,'import { NATIONS, nationByCode }','import { NATIONS, CLUBS, ALL_TEAMS, nationByCode }');
game=replace(game,"const catalogue = NATIONS.map((n) => ({ code: n.short, region: n.region ?? 'Other' }));","const catalogue = (CLUBS.some(n=>n.short===s.homeTeam) ? CLUBS : NATIONS).map((n) => ({ code: n.short, region: n.region ?? 'Other' }));");
game=replace(game,'const a = Math.floor(Math.random() * NATIONS.length);','const a = Math.floor(Math.random() * ALL_TEAMS.length);');
game=replace(game,'Math.floor(Math.random() * (NATIONS.length - 1))','Math.floor(Math.random() * (ALL_TEAMS.length - 1))');
game=replace(game,'return [NATIONS[a], NATIONS[b]];','return [ALL_TEAMS[a], ALL_TEAMS[b]];');
write('src/game/game.ts',game);
let main=read('src/main.ts');main=replace(main,"import { Game } from './game/game';","import { Game } from './game/game';\nimport { localizeSpanish } from './ui/es';");
main=replace(main,'const game = new Game(stage, ui);','localizeSpanish(ui);\nconst game = new Game(stage, ui);');
write('src/main.ts',main);
fs.copyFileSync(new URL('./es.ts',import.meta.url),file('src/ui/es.ts'));
let brand=read('src/brand.ts');brand=replace(brand,"tagline: 'Free 3D football in your browser'","tagline: 'Fútbol 3D gratuito en tu navegador'");brand=replace(brand,"tournamentName: 'XI Nations Cup'","tournamentName: 'Copa XI'");brand=replace(brand,"description: 'A free, open-source 3D football game for the browser. Pick a national team and play — no download, no account.'","description: 'Fútbol 3D de código abierto. Selecciones y clubes, competiciones y entrenamiento. Sin descargas ni registro.'");write('src/brand.ts',brand);
let html=read('index.html');html=replace(html,'<html lang="en">','<html lang="es">');html=replace(html,'%BRAND_NAME% is a free 3D football game for the browser. It needs JavaScript and WebGL2 to run.','%BRAND_NAME% es un juego de fútbol 3D. Necesita JavaScript y WebGL2.');write('index.html',html);
let pkg=JSON.parse(read('package.json'));pkg.repository.url='https://github.com/uptobe8/fifa-diego-soccer-2027';write('package.json',JSON.stringify(pkg,null,2)+'\n');
console.log('SPANISH_PATCH_APPLIED',clubs.length,'clubs');
