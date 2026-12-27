import * as THREE from 'three';
import {MapControls} from 'three/addons/controls/MapControls.js';
import {createClient} from '@supabase/supabase-js';
const DATA=__DATA__;
const IMGB=[8.695470810,-3.978806019,14.502346992,2.322612047];
const SAT='data:image/jpeg;base64,__SAT__';
const SB=createClient('https://xnjvepcslrwvjpkxgnix.supabase.co','sb_publishable_xJ3c2JFDtUY8MPTcQXdiGw_Uh4czrUG');
const CATS={sec:{n:'Sécurité et urgences',c:'#D32F2F'},met:{n:'Météo',c:'#0277BD'},eau:{n:'Eau, électricité, télécoms',c:'#F2B705'},tra:{n:'Transport et voirie',c:'#EF6C00'},san:{n:'Santé et environnement',c:'#2E7D32'},adm:{n:'Administration',c:'#1565C0'},etu:{n:'Études et emploi',c:'#7B1FA2'},eco:{n:'Économie et vie locale',c:'#6D4C41'},int:{n:'Actualité internationale',c:'#00838F'},evt:{n:'Événements',c:'#AD1457'},aut:{n:'Autres et contenus',c:'#78909C'}};
const NIV=['Urgent','Important','Normal','Information'];
// Insécurité : des faits, jamais des personnes
const INS_T={vol_arrache:'Vol à l’arraché',cambriolage:'Cambriolage',braquage:'Braquage',agression:'Agression',tentative:'Tentative de vol',vol_vehicule:'Vol de véhicule',autre:'Autre'};
const INS_P={vol_arrache:['vol à l’arraché','vols à l’arraché'],cambriolage:['cambriolage','cambriolages'],braquage:['braquage','braquages'],agression:['agression','agressions'],tentative:['tentative de vol','tentatives de vol'],vol_vehicule:['vol de véhicule','vols de véhicule'],autre:['autre fait','autres faits']};
const TRANCHE={matin:'Matin',apres_midi:'Après-midi',soir:'Soir',nuit:'Nuit'};
const INS_TITRE={vol_arrache:'Vol à l’arraché signalé',cambriolage:'Cambriolage signalé',braquage:'Braquage signalé',agression:'Agression signalée',tentative:'Tentative de vol signalée',vol_vehicule:'Vol de véhicule signalé',autre:'Fait d’insécurité signalé'};
const TRANCHE_L={matin:'le matin',apres_midi:'l’après-midi',soir:'le soir',nuit:'la nuit'};
const TYPES={sec:[['Incendie',0],['Inondation',0],['Éboulement',0],['Accident',0],['Câble électrique au sol',0],['Personne disparue',0],['Autre danger',1]],
 eau:[['Coupure d’électricité',1],['Coupure d’eau',1],['Poteau électrique endommagé',1],['Fuite d’eau',2],['Éclairage public en panne',2],['Panne de téléphone ou d’internet',2]],
 tra:[['Route impraticable',1],['Pont abîmé',1],['Nid-de-poule',2],['Caniveau bouché',2],['Feu de circulation en panne',2],['Embouteillage anormal',3]],
 san:[['Arbre menaçant',1],['Problème sanitaire',1],['Dépôt d’ordures',2],['Pollution',2],['Eaux stagnantes',2]],
 adm:[['Service public fermé',2],['Démarche bloquée',2],['Information erronée',2]],
 etu:[['Problème dans un établissement scolaire',2],['Concours ou examen',2]],
 eco:[['Marché ou commerce',3],['Événement',3]],
 aut:[['Fausse information',1],['Abus',1],['Autre',2]]};
const PONT=window.SentinelleAndroid||null;
// [bouton, titre, catégorie] : pannes chez soi (eau, électricité, réseaux) et trafic sur la route
const PANNES={electricite:['Électricité','Coupure d’électricité','eau'],eau:['Eau','Coupure d’eau','eau'],reseau_airtel:['Réseau Airtel','Réseau Airtel en panne','eau'],reseau_moov:['Réseau Moov','Réseau Moov en panne','eau'],airtel_money:['Airtel Money','Airtel Money en panne','eau'],moov_money:['Moov Money','Moov Money en panne','eau'],
  bouchon:['Bouchon','Bouchon','tra'],route_bloquee:['Route bloquée','Route bloquée','tra'],accident:['Accident','Accident de la route','tra'],route_inondee:['Route inondée','Route inondée','tra']};
const TRAFIC=k=>PANNES[k]&&PANNES[k][2]==='tra';
const INFOS_T={pharmacie_garde:'Pharmacies de garde',route:'État des routes',train:'Train (Transgabonais)',service:'Services et horaires',autre:'Autres informations'};
const NUM_T={securite:'Police et gendarmerie',urgence:'Pompiers',sante:'Santé et ambulances',violences:'Violences et abus',eau_electricite:'Eau et électricité',autre:'Autres'};
const TYPES_C={concours:'Concours',recrutement:'Recrutement',examen:'Examen',bourse:'Bourse',formation:'Formation',resultats:'Résultats'};
const DOMS={securite:'Défense et sécurité',administration:'Administration',sante:'Santé',education:'Éducation',ecoles:'Grandes écoles',entreprises:'Entreprises',international:'International',autre:'Autres'};
const FIAB={non_verifie:'non vérifiée',officiel:'officiel',partenaire_verifie:'partenaire vérifié',confirme_moderation:'confirmé par la modération',cloture:'clôturé'};
// Seul un modérateur, un partenaire ou un service officiel peut dire « Urgent » ou « Important » :
// la presse non vérifiée et les signalements non confirmés restent au plus « Normal » (2). Même règle dans Notifs.java.
const nivAlerte=a=>a.origine==='presse'&&a.fiabilite!=='confirme_moderation'&&a.fiabilite!=='partenaire_verifie'?Math.max(2,a.niveau):a.niveau;
const nivSignal=s=>s.statut==='confirme'?s.niveau:Math.max(2,s.niveau);
// Concours repérés dans la presse et pas encore vérifiés : ni affichés ni notifiés
const concoursFiables=l=>(l||[]).filter(c=>!(c.origine==='presse'&&c.fiabilite==='a_verifier'));
const STATUT={en_verification:'en vérification',precision_demandee:'précision demandée',transmis:'transmis au service concerné',confirme:'confirmé',cloture:'clôturé'};
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ago=m=>m<1?'à l’instant':m<60?`il y a ${m} min`:m<1440?`il y a ${Math.round(m/60)} h`:`il y a ${Math.round(m/1440)} j`;
const reduit=matchMedia('(prefers-reduced-motion: reduce)').matches;
// Carte détaillée Mapbox quand il y a du réseau ; la carte 3D intégrée prend le relais sans réseau ou en mode économie de données
let MB=null,MBon=false,MBfit=5.4;
const MB_CLE='__MAPBOX__';
const CONSOLE_URL='https://sentinelle-alerte.pages.dev/console/';
const MB_V='3.9.4',MB_GABON=[[8.7,-3.98],[14.5,2.32]];
// Marges : le Gabon entier doit tenir entre le panneau du haut et celui du bas
const mbMarges=()=>{const h=document.getElementById('haut'),b=document.getElementById('bas');return {top:(h?h.getBoundingClientRect().bottom:200)+12,bottom:(b?innerHeight-b.getBoundingClientRect().top:200)+64,left:16,right:64}};
const stock={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const ECO=stock.get('sa_eco')===true;
let MESLIEUX=stock.get('sa_lieux')||[];
let APPAREIL=stock.get('sa_appareil');if(!APPAREIL){APPAREIL=(crypto.randomUUID?crypto.randomUUID():String(Math.random()).slice(2)+Date.now());stock.set('sa_appareil',APPAREIL)}

let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true});}
catch(e){$('erreur').textContent='Cet appareil ne permet pas la 3D. Mettez à jour « Android System WebView » depuis le Play Store.';throw e;}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;$('scene').appendChild(renderer.domElement);
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(35,1,.1,500);
const controls=new MapControls(camera,renderer.domElement);
controls.enableDamping=true;controls.dampingFactor=.12;controls.minDistance=.5;controls.maxDistance=80;controls.maxPolarAngle=1.2;controls.zoomToCursor=true;
scene.add(new THREE.HemisphereLight(0xffffff,0x9aa7b4,2.3));
const sun=new THREE.DirectionalLight(0xffffff,1.5);sun.position.set(-8,20,14);scene.add(sun);

const all=DATA.flatMap(f=>f.p.flatMap(p=>p[0]));
const xs=all.map(c=>c[0]),ys=all.map(c=>c[1]);
const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;
const k=18/Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
const pr=([lon,lat])=>new THREE.Vector2((lon-cx)*k,(lat-cy)*k);
function centre(r){let a=0,x=0,y=0;r.forEach((p,i)=>{const q=r[(i+1)%r.length],z=p.x*q.y-q.x*p.y;a+=z;x+=(p.x+q.x)*z;y+=(p.y+q.y)*z});return{aire:Math.abs(a/2),x:x/(3*a),y:y/(3*a)}}
const tex=new THREE.TextureLoader().load(SAT);
tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=renderer.capabilities.getMaxAnisotropy();
const iw=(IMGB[2]-IMGB[0])*k,ih=(IMGB[3]-IMGB[1])*k;
tex.repeat.set(1/iw,1/ih);tex.offset.set(-((IMGB[0]-cx)*k)/iw,-((IMGB[1]-cy)*k)/ih);
const tons=[0xE2EBDC,0xDCE7E3,0xEAE6D6,0xDDE6EE,0xE7E1EB,0xDFEADD,0xEDE4D8,0xDAE6DE,0xE5EADF];
const ligneMat=new THREE.LineBasicMaterial({color:0x8597A8});
const provinces=DATA.map((f,i)=>{
  const groupe=new THREE.Group();scene.add(groupe);
  const plan=new THREE.MeshStandardMaterial({color:tons[i],roughness:.95});
  const sat=new THREE.MeshStandardMaterial({map:tex,roughness:1});
  const cote=new THREE.MeshStandardMaterial({color:0xC2CCD5,roughness:1});
  const meshes=[];let grand=null;
  f.p.forEach(poly=>{
    const anneaux=poly.map(r=>r.slice(0,-1).map(pr));
    const forme=new THREE.Shape(anneaux[0]);anneaux.slice(1).forEach(t=>forme.holes.push(new THREE.Path(t)));
    const geo=new THREE.ExtrudeGeometry(forme,{depth:.7,bevelEnabled:false});geo.rotateX(-Math.PI/2);
    const m=new THREE.Mesh(geo,[plan,cote]);m.userData.i=i;groupe.add(m);meshes.push(m);
    anneaux.forEach(r=>groupe.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(r.map(p=>new THREE.Vector3(p.x,.71,-p.y))),ligneMat)));
    const c=centre(anneaux[0]);if(!grand||c.aire>grand.aire)grand=c;
  });
  const lab=document.createElement('div');lab.className='lab';lab.textContent=f.nom;$('labels').appendChild(lab);
  $('choix').add(new Option(f.nom,i));
  return{groupe,meshes,plan,sat,cote,lab,ton:tons[i],ancre:new THREE.Vector3(grand.x,.75,-grand.y)};
});
function dansProvince(lon,lat){
  return DATA.findIndex(f=>f.p.some(poly=>{const r=poly[0];let d=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const[xi,yi]=r[i],[xj,yj]=r[j];if((yi>lat)!==(yj>lat)&&lon<(xj-xi)*(lat-yi)/(yj-yi)+xi)d=!d}return d}));
}

let vue='plan',provChoisie=-1;
function peindre(){
  const s=vue==='sat';document.body.classList.toggle('sat',s);
  scene.background=new THREE.Color(s?0xDCE4EA:0xEEF2F5);
  ligneMat.color.setHex(s?0xffffff:0x8597A8);
  provinces.forEach((p,i)=>{
    const on=i===provChoisie;
    p.meshes.forEach(m=>m.material[0]=s?p.sat:p.plan);
    p.plan.color.setHex(on?0xFFE08A:p.ton);p.sat.emissive.setHex(on?0x4A3A00:0x000000);
    p.cote.color.setHex(s?0x5E6B52:0xC2CCD5);p.groupe.position.y=on?.35:0;
  });
  $('vPlan').setAttribute('aria-pressed',!s);$('vSat').setAttribute('aria-pressed',s);
  if(MB&&MB._fond!==vue){MB._fond=vue;MB.setStyle(s?'mapbox://styles/mapbox/standard-satellite':'mapbox://styles/mapbox/standard')}
}
$('vPlan').onclick=()=>{vue='plan';peindre()};
$('vSat').onclick=()=>{vue='sat';peindre()};

// ---------- Données en direct ----------
const NOUV={};let monEnvoi=0;
// Éléments déjà consultés (ouverts dans une liste, sur la carte ou dans le résumé) : les compteurs de l'accueil ne comptent que les autres
const LUS=new Set(stock.get('sa_lus')||[]);let luAttente=[],luMinuteur=0;
function marquerLu(it){
  if(!it||LUS.has(it.id))return;LUS.add(it.id);luAttente.push(it.id);
  clearTimeout(luMinuteur);luMinuteur=setTimeout(()=>{
    let l=[...LUS];if(items.length){const ex=new Set(items.map(x=>x.id));l=l.filter(id=>ex.has(id))}
    stock.set('sa_lus',l.slice(-2000));
    if(PONT&&PONT.lu)try{PONT.lu(luAttente.join(','))}catch(e){}
    luAttente=[];rendreAccueil();
  },300);
}
let concours=[],actus=null,LIEUX={},LIEUXP={},items=[],config={mode_test:false},chargeLe=null,connus=null,focusAttente=null,SUIVIS={},STATS=null,mesPannes=[],infos=null,numeros=null;
const nomLieu=id=>{if(id==='monde')return 'International';const L=LIEUX[id];if(!L)return 'Tout le Gabon';if(L[3]==='province')return `${L[0]} (province)`;return L[3]==='quartier'&&LIEUX[L[4]]?`${L[0]}, ${LIEUX[L[4]][0]}`:L[0]};
function etat(t,c){$('etat').textContent=t;$('etat').className='etat '+c;const a=$('acEtat');if(a){a.textContent=t;a.className='acEtat '+c}}
const heure=d=>new Date(d).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
const minutes=t=>Math.max(0,Math.round((Date.now()-t)/60000));
function preparer(d){
  LIEUX={};LIEUXP={};if(d.concours)concours=concoursFiables(d.concours);
  d.lieux.forEach(l=>{LIEUX[l.id]=[l.nom,l.lon,l.lat,l.type||'ville',l.ville_id];LIEUXP[l.id]=dansProvince(l.lon,l.lat)});
  SUIVIS={};(d.suivis||[]).forEach(x=>{(SUIVIS[(x.cible_type==='alerte'?'a':'s')+x.cible_id]??=[]).push(x)});STATS=d.stats||STATS;
  const tms=t=>new Date(t).getTime();
  const vus=new Set(stock.get('sa_confirmes')||[]);
  items=[
    ...d.alertes.map(a=>({id:'a'+a.id,aid:a.id,ut:a.utiles||0,in_:a.inutiles||0,off:a.origine!=='presse'&&a.origine!=='meteo',met:a.origine==='meteo',nbs:a.nb_sources||1,res:a.resolus||0,lieu:a.categorie==='int'?'monde':a.lieu_id,cat:a.categorie,niv:nivAlerte(a),type:'A',titre:a.titre,resume:a.resume,url:a.source_url,source:a.source_nom,
      src:a.origine==='meteo'?'Prévision automatique, à confirmer':a.origine==='presse'?`${a.source_nom||'Presse'}, presse, ${FIAB[a.fiabilite]}`:`${a.source_nom?a.source_nom+', ':''}${FIAB[a.fiabilite]}`,t:tms(a.publie_le)})),
    ...d.signalements.map(s=>({id:'s'+s.id,sid:s.id,ut:s.utiles||0,in_:s.inutiles||0,nbs:s.nb_sources||1,res:s.resolus||0,clos:s.statut==='cloture',lieu:s.categorie==='int'?'monde':s.lieu_id,cat:s.categorie,niv:nivSignal(s),type:'S',titre:s.titre,resume:s.description,url:s.source_url,source:s.source_nom,
      typeP:s.type_probleme,question:s.statut==='precision_demandee'?s.motif_moderation:null,photo:s.photo?SB.storage.from('photos').getPublicUrl(s.photo).data.publicUrl:null,citoyen:s.origine==='citoyen',conf:s.confirmations,dejaVu:vus.has(s.id),
      src:(s.origine==='presse'?`${s.source_nom||'Presse'}, presse`:'Signalé par un citoyen')+', '+(STATUT[s.statut]||s.statut),t:tms(s.cree_le)})),
    ...(d.pannes||[]).filter(p=>PANNES[p.type]).map(p=>({id:'p'+p.type+'_'+p.lieu_id+(p.a_id?'_'+p.a_id:''),a:p.a_id&&LIEUX[p.a_id]?p.a_id:null,lieu:p.lieu_id,cat:PANNES[p.type][2],niv:p.personnes>=3||p.type==='accident'?1:2,type:'P',ptype:p.type,nbp:p.personnes,
      titre:`${PANNES[p.type][1]}${p.a_id&&LIEUX[p.a_id]?` : ${LIEUX[p.lieu_id]?LIEUX[p.lieu_id][0]:''} → ${LIEUX[p.a_id][0]}`:''}, ${TRAFIC(p.type)?`signalé par ${p.personnes} personne${p.personnes>1?'s':''}`:`${p.personnes} habitant${p.personnes>1?'s':''}`}`,resume:`Première déclaration à ${heure(p.depuis)}, dernière ${ago(minutes(tms(p.derniere)))}.${TRAFIC(p.type)?' Disparaît au bout de 2 heures sans nouvelle déclaration.':''}`,src:TRAFIC(p.type)?'Déclaré par des usagers de la route, non vérifié':'Déclaré par des habitants, non vérifié',t:tms(p.derniere)})),
    // Insécurité : chaque fait apparaît dès l'envoi, regroupé par lieu. Publiés : type, lieu, jour, moment de la journée. Rien d'autre.
    ...(d.faits||[]).filter(f=>LIEUX[f.lieu_id]).map(f=>({id:'f'+f.id,lieu:f.lieu_id,cat:'sec',niv:f.type==='braquage'||f.type==='agression'?1:2,type:'I',ut:0,in_:0,
      titre:INS_TITRE[f.type]||'Fait d’insécurité signalé',resume:`${new Date(f.moment+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})}, ${TRANCHE_L[f.tranche]||''}.`,
      src:'Signalé anonymement par un habitant, non vérifié',t:tms(f.moment+'T12:00:00')}))];
  items.forEach(it=>{it.prov=it.lieu&&LIEUX[it.lieu]?LIEUXP[it.lieu]:-1;it.min=minutes(it.t)});
  if(connus){
    // Ce que je viens d'envoyer moi-même n'est pas annoncé comme une nouveauté
    const nouv=items.filter(it=>!connus.has(it.id)&&!(it.citoyen&&monEnvoi&&Math.abs(it.t-monEnvoi)<180000)).sort((a,b)=>a.niv-b.niv);
    nouv.forEach(it=>NOUV[it.id]=Date.now());
    if(nouv.length===1){const it=nouv[0];toast(`Nouveau${it.niv<=1?', '+NIV[it.niv].toLowerCase():''} : ${it.titre}, ${it.lieu?nomLieu(it.lieu):'tout le Gabon'}. Touchez pour voir.`,()=>window.saFocus(it.id),7000)}
    else if(nouv.length>1)toast(`${nouv.length} nouveautés, dont ${nouv.filter(i=>i.niv<=1).length} urgentes ou importantes. Touchez pour ouvrir le résumé.`,()=>{rendreResume();ouvrirFeuille('sResume')},7000);
  }
  connus=new Set(items.map(it=>it.id));
  items.forEach(it=>{it.neuf=NOUV[it.id]&&Date.now()-NOUV[it.id]<30*60000});
  remplirLieux();rendreFiltres();construirePoints();if(!NOMS)preparerNoms();
  if(feuille===$('sResume'))rendreResume();
  rendreAccueil();
  essayerFocus();
  if(feuille===$('sActu'))rendreActu();
}
let enCours=false,relance=false;
async function charger(){
  if(enCours){relance=true;return}enCours=true;
  try{
    const depuis=new Date(Date.now()-14*864e5).toISOString();
    const [l,a,s,c,cc,sv,pa,st,zi]=await Promise.all([
      SB.from('lieux').select('id,nom,province,lat,lon,type,ville_id'),
      SB.from('alertes').select('id,titre,resume,categorie,niveau,lieu_id,origine,fiabilite,source_nom,source_url,publie_le,nb_sources,resolus,utiles,inutiles').order('publie_le',{ascending:false}).limit(400),
      SB.from('signalements').select('id,titre,description,categorie,type_probleme,motif_moderation,niveau,lieu_id,photo,origine,source_nom,source_url,statut,confirmations,cree_le,nb_sources,resolus,utiles,inutiles').gte('cree_le',depuis).order('cree_le',{ascending:false}).limit(400),
      SB.rpc('config_publique'),
      SB.from('concours').select('id,intitule,organisateur,type,domaine,date_limite,date_epreuve,lieu,details,conditions,pieces,frais,lieu_depot,contact,lien,source_nom,source_url,origine,fiabilite,cree_le').order('date_limite',{ascending:true,nullsFirst:false}).limit(300),
      SB.from('suivis').select('cible_type,cible_id,texte,auteur_role,source_nom,source_url,cree_le').gte('cree_le',depuis).order('cree_le').limit(1000),
      SB.rpc('pannes_actives_v3'),SB.rpc('stats_publiques'),SB.rpc('faits_publics',{p_jours:30})]);
    const err=[l,a,s].find(r=>r.error);if(err)throw err.error;
    config=c.data||config;chargeLe=Date.now();if(!cc.error){concours=concoursFiables(cc.data);majSuivis()}
    const d={lieux:l.data,alertes:a.data,signalements:s.data,concours,suivis:sv.error?[]:sv.data,pannes:pa.error?[]:pa.data,stats:st.error?null:st.data,faits:zi.error?[]:zi.data,quand:chargeLe};
    stock.set('sa_cache',d);preparer(d);etat('En direct, à jour à '+heure(chargeLe),'ok');
    // Seulement si l'utilisateur a la page sous les yeux : sinon les notifications seraient perdues
    if(PONT&&!document.hidden)try{PONT.vu()}catch(e){}
    viderFile();
  }catch(e){
    const d=stock.get('sa_cache');
    if(d&&!items.length)preparer(d);
    etat(d?'Hors connexion, données de '+heure(d.quand):'Hors connexion','ko');
  }finally{enCours=false;if(relance){relance=false;charger()}}
}
let attente;const rechargerBientot=()=>{clearTimeout(attente);attente=setTimeout(charger,800)};
// Économie de données : pas de temps réel, actualisation toutes les 5 minutes, photos à la demande
if(!ECO)SB.channel('maj').on('postgres_changes',{event:'*',schema:'public',table:'maj'},rechargerBientot).subscribe();
setInterval(()=>{if(!document.hidden)charger()},ECO?300000:60000);
setInterval(()=>{items.forEach(it=>it.min=minutes(it.t));if(feuille===$('sResume'))rendreResume()},30000);
$('etat').onclick=()=>{etat('Actualisation…','att');charger()};
addEventListener('online',()=>{charger();viderFile()});addEventListener('offline',()=>etat('Hors connexion','ko'));
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(!chargeLe||Date.now()-chargeLe>(ECO?300000:60000)))charger()});

// ---------- Points ----------
const filtre={type:'tout',niv:[true,true,true,true],cat:Object.fromEntries(Object.keys(CATS).map(c=>[c,true]))};
const visible=it=>(filtre.type==='tout'||filtre.type===it.type)&&filtre.niv[it.niv]&&filtre.cat[it.cat];
let points=[],ouvert=null,pt_r=0,amas=[];
function construirePoints(){
  $('points').innerHTML='';points=[];amas=[];
  const parLieu={};
  items.filter(it=>visible(it)&&it.lieu&&LIEUX[it.lieu]).forEach(it=>{const g=(parLieu[it.lieu]??={});(g[it.type==='I'?'ins':it.cat]??=[]).push(it)});
  Object.entries(parLieu).forEach(([lieu,gc])=>{
    const gs=Object.values(gc).map(g=>g.sort((a,b)=>a.niv-b.niv||a.min-b.min)).sort((a,b)=>a[0].niv-b[0].niv);
    const L=LIEUX[lieu],p=pr([L[1],L[2]]);
    gs.forEach((g,i)=>{
      const niv=g[0].niv,c=CATS[g[0].cat],n=gs.length;
      const a=i/n*Math.PI*2-Math.PI/2,r=n<=1?0:n<=3?20:14+n*4;pt_r=r;
      const el=document.createElement('button');el.type='button';el.className='pt n'+niv;el.style.setProperty('--c',c.c);
      el.setAttribute('aria-label',`${nomLieu(lieu)}, ${g[0].type==='I'?'insécurité signalée':c.n} : ${g.length} ${g[0].type==='I'?'signalement':'élément'}${g.length>1?'s':''}, le plus haut niveau est ${NIV[niv]}`);
      el.innerHTML=`<span class="r"></span><span class="d">${niv===0?'!!':niv===1?'!':''}</span>${g.length>1?`<span class="b">${g.length}</span>`:''}`;
      const pt={key:lieu+'|'+(g[0].type==='I'?'ins':g[0].cat),lieu,r:pt_r,items:g,el,prov:LIEUXP[lieu],ancre:new THREE.Vector3(p.x,.72,-p.y),dx:Math.cos(a)*r,dy:Math.sin(a)*r,x:0,y:0};
      el.onclick=()=>ouvrir(pt);
      $('points').appendChild(el);points.push(pt);
    });
  });
  // Lignes des axes de circulation signalés
  $('axes').innerHTML='';AXES=[];
  items.filter(it=>visible(it)&&it.a&&LIEUX[it.lieu]&&LIEUX[it.a]).forEach(it=>{
    const col=it.ptype==='bouchon'?'#EF6C00':it.ptype==='route_inondee'?'#1565C0':'#D32F2F';
    const g=document.createElementNS('http://www.w3.org/2000/svg','g');
    g.innerHTML=`<line class="fond" stroke="#fff" stroke-width="10" stroke-linecap="round"/><line stroke="${col}" stroke-width="6" stroke-linecap="round" ${it.ptype==='route_bloquee'?'stroke-dasharray="2 9"':''}/><path fill="${col}" stroke="#fff" stroke-width="1.5"/>`;
    $('axes').appendChild(g);
    const A=LIEUX[it.lieu],B=LIEUX[it.a],pa=pr([A[1],A[2]]),pb=pr([B[1],B[2]]);
    AXES.push({g,l:g.querySelectorAll('line'),f:g.querySelector('path'),a:new THREE.Vector3(pa.x,.72,-pa.y),b:new THREE.Vector3(pb.x,.72,-pb.y),pa:LIEUXP[it.lieu],pb:LIEUXP[it.a],la:[A[1],A[2]],lb:[B[1],B[2]]});
  });
  const n=items.filter(visible).length;
  $('nb').textContent=`${n} affiché${n>1?'s':''} sur ${items.length}.`;
  const nat=items.filter(it=>visible(it)&&it.cat!=='int'&&!(it.lieu&&LIEUX[it.lieu])).length;
  const mon=items.filter(it=>visible(it)&&it.cat==='int').length;
  $('bMonde').hidden=!mon;$('bMonde').innerHTML=`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#00838F" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>Monde <b>${mon}</b>`;
  $('bMonde').setAttribute('aria-label',`Actualité internationale : ${mon} élément${mon>1?'s':''}`);
  $('bNational').hidden=!nat;$('bNational').innerHTML=`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1D56A5" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>Tout le Gabon <b>${nat}</b>`;
  $('bNational').setAttribute('aria-label',`Tout le Gabon : ${nat} alerte${nat>1?'s':''} sans lieu précis`);
  if(ouvert){const q=points.find(p=>p.key===ouvert.key);q?ouvrir(q):fermerPop()}
}
const ROLE={admin:'Modération',moderateur:'Modération',partenaire:'Organisme',robot:'Veille presse',habitants:'Habitants',systeme:'Sentinelle'};
function frise(it){
  const l=SUIVIS[it.id];if(!l||!l.length)return '';
  const e=[{t:it.t,txt:it.type==='A'?'Publication':'Signalement reçu'},...l.map(x=>({t:new Date(x.cree_le).getTime(),txt:x.texte,qui:ROLE[x.auteur_role]||'',url:x.source_url}))];
  return `<details class="suivi" ${it.niv<=1?'open':''}><summary>Suivi (${l.length} mise${l.length>1?'s':''} à jour)</summary><ol>${e.map(x=>`<li><span class="meta">${new Date(x.t).toLocaleDateString('fr-FR',{day:'numeric',month:'short'})} à ${heure(x.t)}${x.qui?', '+esc(x.qui):''}</span>${esc(x.txt)}${x.url?` <a href="${esc(x.url)}" target="_blank" rel="noopener">article</a>`:''}</li>`).join('')}</ol></details>`;
}
const POUCE='<path d="M7 10v11"/><path d="M15 5.9 14 10h5.8a2 2 0 0 1 1.9 2.6l-2.3 7A2 2 0 0 1 17.5 21H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h2.8a2 2 0 0 0 1.8-1.1L12 2a3.1 3.1 0 0 1 3 3.9Z"/>';
const ICO={haut:`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${POUCE}</svg>`,
  bas:`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="transform:rotate(180deg)">${POUCE}</svg>`,
  part:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
  son:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4zM15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13"/></svg>',
  ok:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>'};
function ligneItem(it){
  marquerLu(it);
  const resolu=(stock.get('sa_resolus')||[]).includes(it.id),j=mesPannes.find(p=>it.type==='P'&&p.type===it.ptype&&p.lieu_id===it.lieu&&(p.a_id||null)===(it.a||null));
  const photo=it.photo?(ECO?`<button type="button" class="lien" data-photo="${esc(it.photo)}">Afficher la photo</button>`:`<img src="${esc(it.photo)}" alt="Photo jointe au signalement" loading="lazy">`):'';
  const actions=[
    it.met?'<a href="https://open-meteo.com/" target="_blank" rel="noopener">Prévisions Open-Meteo (CC BY 4.0)</a>':it.url?`<a href="${esc(it.url)}" target="_blank" rel="noopener">Lire l’article${it.source?' sur '+esc(it.source):''}</a>`:'',
    it.citoyen?`<button type="button" class="vu" data-vu="${it.sid}" ${it.dejaVu?'disabled':''}>${it.dejaVu?'Vous l’avez confirmé':'Je le vois aussi'} (${it.conf})</button>`:'',
    it.type==='P'?(j?`<button type="button" class="vu" data-finpanne="${it.ptype}">${TRAFIC(it.ptype)?'C’est fini':'C’est revenu chez moi'}</button>`:`<button type="button" class="vu" data-panne="${it.ptype}" data-plieu="${it.lieu}" data-pa="${it.a||''}">${TRAFIC(it.ptype)?'Je le confirme':'J’ai aussi cette panne'}</button>`):'',
    it.type==='I'?`<button type="button" class="vu" data-insecu="${it.lieu}">Signaler un fait ici</button>`:'',
    it.type==='I'&&(stock.get('sa_mesfaits')||[]).includes(Number(it.id.slice(1)))?`<button type="button" class="vu" data-retirerfait="${it.id.slice(1)}">Retirer mon signalement</button>`:'',
    it.type!=='P'&&it.type!=='I'&&it.cat!=='int'&&!it.met&&!it.clos?`<button type="button" class="vu" data-resolu="${it.id}" ${resolu?'disabled':''}>${resolu?'Vous avez indiqué « résolu »':'C’est résolu'}${it.res?` (${it.res}/3)`:''}</button>`:'',
    it.cat==='sec'&&it.niv<=1&&it.type!=='I'?`<button type="button" class="vu sur" data-securite="${it.id}">Je suis en sécurité</button>`:''].filter(Boolean).join('');
  const conteste=it.in_>=3&&it.in_>it.ut,monVote=(stock.get('sa_votes')||{})[it.id]||0;
  const votes=it.type==='P'||it.type==='I'?'':`<span class="votes" role="group" aria-label="Cet élément est-il utile ?"><button type="button" class="pouce haut" data-vote="1" data-vid="${it.id}" aria-pressed="${monVote===1}" aria-label="Utile, ${it.ut} vote${it.ut>1?'s':''}">${ICO.haut}<b>${it.ut}</b></button><button type="button" class="pouce bas" data-vote="-1" data-vid="${it.id}" aria-pressed="${monVote===-1}" aria-label="Pas utile, ${it.in_} vote${it.in_>1?'s':''}">${ICO.bas}<b>${it.in_}</b></button></span>`;
  return `<li${conteste?' class="conteste"':''}><span class="tete">${it.neuf?'<span class="neuf">Nouveau</span>':''}<span class="niv v${it.niv}">${NIV[it.niv]}</span>${it.cat==='int'?'<span class="badgeI">International</span>':''}${conteste?'<span class="badgeC">Contesté</span>':''}${it.off?`<span class="badge">${ICO.ok} Officiel</span>`:''}${it.nbs>1?`<button type="button" class="nbs" data-sources="${it.id}">${it.nbs} sources</button>`:''}</span>
   <strong>${esc(it.titre)}</strong>${it.resume?`<span class="desc">${esc(it.resume)}</span>`:''}${it.question?`<span class="desc"><strong>Question de la modération :</strong> ${esc(it.question)}</span>`:''}${photo}
   <span class="meta">${it.type==='A'?'Alerte':it.type==='P'?(TRAFIC(it.ptype)?'Trafic':'Panne'):it.type==='I'?'Insécurité':'Signalement'+(it.typeP?' ('+esc(it.typeP)+')':'')}, ${esc(it.src)}</span><span class="meta">${it.type==='I'?'Ni nom, ni heure précise, ni précisions écrites ne sont publiés.':`${ago(it.min)}, ${heure(it.t)}`}</span>
   <span class="srcs" data-liste="${it.id}" hidden></span>${frise(it)}
   ${actions?`<span class="act">${actions}</span>`:''}
   <span class="act petit">${votes}<button type="button" class="ico" data-partager="${it.id}">${ICO.part} Partager</button><button type="button" class="ico" data-ecouter="${it.id}">${ICO.son} Écouter</button></span></li>`;
}
function ouvrir(pt){
  ouvert=pt;points.forEach(p=>p.el.classList.toggle('actif',p===pt));
  const c=CATS[pt.items[0].cat];
  $('pop').style.setProperty('--c',c.c);
  $('pop').innerHTML=`<div class="ph"><span class="sw"></span><div><strong>${esc(pt.titre||nomLieu(pt.lieu))}</strong><span>${pt.titre?'Lieux proches':pt.items.every(x=>x.type==='I')?'Insécurité signalée par les habitants':esc(c.n)}, ${pt.items.length} ${pt.items.every(x=>x.type==='I')?'signalement':'élément'}${pt.items.length>1?'s':''}</span></div><button type="button" class="x" aria-label="Fermer">×</button></div><ul class="items">${pt.items.map(ligneItem).join('')}</ul>`;
  $('pop').hidden=false;$('pop').querySelector('.x').onclick=fermerPop;
}
function fermerPop(){ouvert=null;$('pop').hidden=true;points.forEach(p=>p.el.classList.remove('actif'))}
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-vu]');if(!b)return;
  b.disabled=true;const id=Number(b.dataset.vu);
  const {data}=await SB.rpc('confirmer_signalement',{p_id:id,p_appareil:APPAREIL});
  if(data&&data.ok){const v=new Set(stock.get('sa_confirmes')||[]);v.add(id);stock.set('sa_confirmes',[...v]);b.textContent=`Vous l’avez confirmé (${data.confirmations})`}
  else{b.disabled=false;toast('Confirmation impossible pour le moment.')}
});

const trouver=id=>items.find(x=>x.id===id);
function texteItem(it){return `${NIV[it.niv]} : ${it.titre}\n${nomLieu(it.lieu)}\n${it.src}${it.url?'\n'+it.url:''}\nVia l’application Sentinelle Alerte`}
function partager(t){
  if(PONT&&PONT.partager){try{PONT.partager(t);return}catch(e){}}
  if(navigator.share){navigator.share({text:t}).catch(()=>{});return}
  open('https://wa.me/?text='+encodeURIComponent(t),'_blank');
}
function lire(t){
  if(PONT&&PONT.lire){try{PONT.lire(t);return}catch(e){}}
  if(!window.speechSynthesis){toast('La lecture à voix haute n’est pas disponible sur cet appareil.');return}
  speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='fr-FR';speechSynthesis.speak(u);
}
const pourLire=it=>`${NIV[it.niv]}. ${it.titre}. ${it.lieu?nomLieu(it.lieu):'Tout le Gabon'}. ${it.resume||''}`;
async function declarerPanne(type,lieu){
  const {data,error}=await SB.rpc('declarer_panne',{p_type:type,p_lieu_id:lieu||null,p_lat:null,p_lon:null,p_appareil:APPAREIL});
  if(error||!data||!data.ok){toast(data&&data.erreur==='limite'?'Trop de déclarations en peu de temps. Réessayez plus tard.':'La panne n’a pas pu être déclarée.');return false}
  if(connus)connus.add('p'+type+'_'+data.lieu_id);monEnvoi=Date.now();
  stock.set('sa_dernier_lieu',data.lieu_id);try{PONT&&PONT.jaiDeclare&&PONT.jaiDeclare(type+'_'+data.lieu_id)}catch(e){}toast(`${PANNES[type][1]} signalé${TRAFIC(type)&&type!=='route_bloquee'&&type!=='route_inondee'?'':'e'} à ${nomLieu(data.lieu_id)}. Merci.`);await chargerMesPannes();charger();return true;
}
async function chargerMesPannes(){const {data}=await SB.rpc('mes_pannes_v2',{p_appareil:APPAREIL});mesPannes=data||[];if($('sSignaler')&&feuille===$('sSignaler'))rendrePannes()}
document.addEventListener('click',async e=>{
  const pv=e.target.closest('[data-vote]');
  if(pv){
    const it=trouver(pv.dataset.vid);if(!it)return;
    const votes=stock.get('sa_votes')||{},avant=votes[it.id]||0,choix=Number(pv.dataset.vote),apres=avant===choix?0:choix;
    // affichage immédiat, puis confirmation par le serveur
    it.ut+=(apres===1)-(avant===1);it.in_+=(apres===-1)-(avant===-1);
    if(apres)votes[it.id]=apres;else delete votes[it.id];stock.set('sa_votes',votes);
    const g=pv.parentNode;g.querySelector('.haut').setAttribute('aria-pressed',apres===1);g.querySelector('.bas').setAttribute('aria-pressed',apres===-1);
    g.querySelector('.haut b').textContent=it.ut;g.querySelector('.bas b').textContent=it.in_;
    const {data}=await SB.rpc('voter',{p_type:it.type==='A'?'alerte':'signalement',p_id:it.aid||it.sid,p_valeur:apres,p_appareil:APPAREIL});
    if(!data||!data.ok){toast(data&&data.erreur==='limite'?'Trop de votes aujourd’hui.':'Le vote n’a pas pu être enregistré.');return}
    it.ut=data.utiles;it.in_=data.inutiles;g.querySelector('.haut b').textContent=it.ut;g.querySelector('.bas b').textContent=it.in_;
    if(apres===-1&&!data.masque)toast('Merci. Au-delà de 5 avis « pas utile », l’élément est masqué et vérifié par la modération.');
    if(data.masque){toast('Merci. Jugé pas utile par plusieurs personnes : masqué en attendant la modération.');charger()}
    return;
  }
  const t=e.target.closest('[data-partager],[data-ecouter],[data-securite],[data-resolu],[data-sources],[data-panne],[data-finpanne],[data-photo]');if(!t)return;
  const d=t.dataset;
  if(d.partager){const it=trouver(d.partager);if(it)partager(texteItem(it))}
  else if(d.ecouter){const it=trouver(d.ecouter);if(it)lire(pourLire(it))}
  else if(d.securite){const it=trouver(d.securite);partager(`Je suis en sécurité.${it?`\n(${it.titre}, ${nomLieu(it.lieu)})`:''}\nMessage envoyé depuis Sentinelle Alerte`)}
  else if(d.photo){const i=document.createElement('img');i.src=d.photo;i.alt='Photo jointe au signalement';t.replaceWith(i)}
  else if(d.resolu){
    t.disabled=true;const it=trouver(d.resolu);if(!it)return;
    const {data}=await SB.rpc('marquer_resolu',{p_type:it.type==='A'?'alerte':'signalement',p_id:it.aid||it.sid,p_appareil:APPAREIL});
    if(data&&data.ok){const l=stock.get('sa_resolus')||[];l.push(it.id);stock.set('sa_resolus',l);t.textContent='Vous avez indiqué « résolu »';toast(data.resolus>=3?'Merci. Trois habitants l’ont indiqué : la situation est marquée comme résolue.':`Merci. ${data.resolus||1} habitant${(data.resolus||1)>1?'s l’ont':' l’a'} indiqué sur 3 nécessaires.`);charger()}
    else{t.disabled=false;toast('Impossible pour le moment. Réessayez.')}
  }
  else if(d.sources){
    const z=document.querySelector(`[data-liste="${d.sources}"]`);if(!z)return;
    if(!z.hidden){z.hidden=true;return}
    const it=trouver(d.sources);z.hidden=false;z.innerHTML='<span class="meta">Chargement…</span>';
    const {data}=await SB.from('sources_incident').select('source_nom,source_url,titre,publie_le').eq('cible_type',it.type==='A'?'alerte':'signalement').eq('cible_id',it.aid||it.sid).order('publie_le');
    z.innerHTML=(data||[]).map(x=>`<a href="${esc(x.source_url)}" target="_blank" rel="noopener">${esc(x.source_nom||'Presse')} : ${esc(x.titre||'article')}</a>`).join('')||'<span class="meta">Sources indisponibles.</span>';
  }
  else if(d.panne){t.disabled=true;if(d.pa)await declarerTrafic(d.panne,d.plieu,d.pa);else await declarerPanne(d.panne,d.plieu);t.disabled=false}
  else if(d.finpanne){await SB.rpc('fin_panne',{p_type:d.finpanne,p_appareil:APPAREIL});toast('Merci, c’est noté.');await chargerMesPannes();charger()}
});

window.saFocus=id=>{if(String(id)==='resume'){rendreResume();ouvrirFeuille('sResume');return}focusAttente=String(id);essayerFocus()};
function essayerFocus(){
  if(!focusAttente)return;
  if(focusAttente[0]==='c'){const id=Number(focusAttente.slice(1));if(!concours.some(c=>c.id===id))return;focusAttente=null;ongletActu='concours';filtreC={dom:'',type:'',suivis:false,clos:true};ouvrirActu();
    setTimeout(()=>{const e=document.querySelector(`[data-conc="${id}"]`);if(e){e.scrollIntoView({block:'center'});e.classList.add('vise')}},200);return}
  if(!items.length)return;
  const it=items.find(x=>x.id===focusAttente);if(!it)return;focusAttente=null;
  fermerFeuille();
  if(!it.lieu||!LIEUX[it.lieu]){ouvrirNational(it.id,it.cat==='int');return}
  if(ACCUEIL)montrerAccueil(false);
  if(!visible(it)){toutReafficher();rendreFiltres();construirePoints()}
  const pt=points.find(p=>p.items.includes(it)),L=LIEUX[it.lieu],p=pr([L[1],L[2]]);
  aller(new THREE.Vector3(p.x,0,-p.y),12);if(pt)ouvrir(pt);
}

// ---------- Filtres ----------
function rendreFiltres(){
  $('chips').innerHTML=Object.entries(CATS).map(([id,c])=>`<button type="button" class="chip" data-cat="${id}" aria-pressed="${filtre.cat[id]}" style="--c:${c.c}"><span class="sw"></span>${esc(c.n)}</button>`).join('');
  const seg=[['tout','Tout'],['A','Alertes'],['S','Signalements'],['P','Pannes et trafic'],['I','Insécurité']].map(([v,t])=>`<button type="button" data-type="${v}" aria-pressed="${filtre.type===v}">${t}</button>`).join('');
  const niv=NIV.map((t,i)=>`<button type="button" class="chip" data-niv="${i}" aria-pressed="${filtre.niv[i]}" style="--c:${['#B3261E','#EF6C00','#8A96A3','#C5CDD5'][i]}"><span class="sw"></span>${t} (${items.filter(x=>x.niv===i).length})</button>`).join('');
  const cat=Object.entries(CATS).map(([id,c])=>`<button type="button" class="chip" data-cat="${id}" aria-pressed="${filtre.cat[id]}" style="--c:${c.c}"><span class="sw"></span>${esc(c.n)} (${items.filter(x=>x.cat===id).length})</button>`).join('');
  $('cFiltres').innerHTML=`<h3>Type</h3><div class="seg" role="group" aria-label="Type">${seg}</div><h3>Niveau d’urgence</h3><div class="grille">${niv}</div><h3>Catégories</h3><div class="grille">${cat}</div><p></p><button type="button" class="sec" data-tout="1">Réinitialiser les filtres</button>`;
  const actifs=(filtre.type!=='tout')+filtre.niv.filter(v=>!v).length+Object.values(filtre.cat).filter(v=>!v).length;
  $('bFiltres').textContent=actifs?`Filtres (${actifs})`:'Filtres';
}
function toutReafficher(){filtre.type='tout';filtre.niv.fill(true);Object.keys(filtre.cat).forEach(c=>filtre.cat[c]=true)}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-cat],[data-niv],[data-type],[data-tout]');if(!b)return;
  if(b.dataset.cat)filtre.cat[b.dataset.cat]=!filtre.cat[b.dataset.cat];
  if(b.dataset.niv)filtre.niv[b.dataset.niv]=!filtre.niv[b.dataset.niv];
  if(b.dataset.type)filtre.type=b.dataset.type;
  if(b.dataset.tout)toutReafficher();
  rendreFiltres();construirePoints();
});

// ---------- Feuilles ----------
let feuille=null;
function ouvrirFeuille(id){fermerPop();if(feuille)feuille.hidden=true;feuille=$(id);$('fond').hidden=false;feuille.hidden=false;feuille.querySelector('.fermer').focus()}
function fermerFeuille(){if(!feuille)return;feuille.hidden=true;$('fond').hidden=true;feuille=null}
document.querySelectorAll('.fermer').forEach(b=>b.onclick=fermerFeuille);
$('fond').onclick=fermerFeuille;
addEventListener('keydown',e=>{if(e.key==='Escape'){const ouvert=!$('fond').hidden||!$('pop').hidden;fermerFeuille();fermerPop();if(!ouvert&&carteLoin())toutVoir()}});
$('bFiltres').onclick=()=>ouvrirFeuille('sFiltres');
function ligneResume(it){
  marquerLu(it);
  const c=CATS[it.cat],lieu=nomLieu(it.lieu);
  const corps=`<span class="barre"></span><div><span class="tete">${it.neuf?'<span class="neuf">Nouveau</span>':''}<span class="niv v${it.niv}">${NIV[it.niv]}</span>${it.off?`<span class="badge">${ICO.ok} Officiel</span>`:''}${it.nbs>1?`<span class="meta">${it.nbs} sources</span>`:''}${it.in_>=3&&it.in_>it.ut?'<span class="badgeC">Contesté</span>':''}${it.ut?`<span class="meta">${it.ut} utile${it.ut>1?'s':''}</span>`:''}</span><strong>${esc(it.titre)}</strong><span class="meta">${esc(lieu)}, ${it.type==='A'?'alerte':it.type==='P'?(TRAFIC(it.ptype)?'trafic':'panne'):it.type==='I'?'insécurité, '+esc(it.resume.replace(/\.$/,'')):'signalement'}${it.type==='I'?'':', '+ago(it.min)}</span><span class="meta">${esc(it.src)}</span></div>`;
  return `<li><button type="button" class="ligneR" data-item="${it.id}" style="--c:${c.c}">${corps}</button></li>`;
}
// Distance en km entre deux points
const km=(a,b,c,d)=>{const r=Math.PI/180,x=(d-b)*r*Math.cos((a+c)/2*r),y=(c-a)*r;return Math.sqrt(x*x+y*y)*6371};
function presDeMesLieux(it,rayon){
  if(!it.lieu||!LIEUX[it.lieu])return false;const L=LIEUX[it.lieu];
  if(L[3]==='province')return MESLIEUX.some(id=>LIEUX[id]&&LIEUXP[id]===LIEUXP[it.lieu]);
  return MESLIEUX.some(id=>LIEUX[id]&&(id===it.lieu||LIEUX[it.lieu][4]===id||km(LIEUX[id][2],LIEUX[id][1],L[2],L[1])<=rayon));
}
function rendreResume(){
  const urg=items.filter(i=>i.niv<=1&&i.type!=='P'&&i.type!=='I').sort((a,b)=>a.niv-b.niv||a.min-b.min).slice(0,8);
  const rec=items.filter(i=>i.min<=180&&i.type!=='P'&&i.type!=='I'&&!urg.includes(i)).sort((a,b)=>a.min-b.min);
  const pres=MESLIEUX.length?items.filter(i=>i.type!=='P'&&i.type!=='I'&&presDeMesLieux(i,reglage().rayon||5)).sort((a,b)=>a.niv-b.niv||a.min-b.min).slice(0,10):[];
  const pannes=items.filter(i=>i.type==='P'&&!TRAFIC(i.ptype)).sort((a,b)=>b.nbp-a.nbp);
  const trafic=items.filter(i=>i.type==='P'&&TRAFIC(i.ptype)).sort((a,b)=>a.niv-b.niv||b.nbp-a.nbp);
  const zonesI=items.filter(i=>i.type==='I'&&(!MESLIEUX.length||presDeMesLieux(i,reglage().rayon||5))).sort((a,b)=>b.t-a.t||a.niv-b.niv).slice(0,10);
  const neufs=items.filter(i=>i.neuf).sort((a,b)=>a.min-b.min);
  const u=items.filter(i=>i.niv===0).length,im=items.filter(i=>i.niv===1).length,r3=items.filter(i=>i.min<=180).length;
  const st=STATS&&STATS.recus?`<p class="meta stats">Ce mois-ci : ${STATS.recus} signalement${STATS.recus>1?'s':''} d’habitants reçu${STATS.recus>1?'s':''}, ${STATS.traites} traité${STATS.traites>1?'s':''}${STATS.delai_h!=null?`, prise en charge en ${STATS.delai_h<1?'moins d’une heure':Math.round(STATS.delai_h)+' h'} (médiane)`:''}.</p>`:'';
  const bloc=(t,l,vide)=>`<h3>${t}</h3><ul class="liste">${l.map(ligneResume).join('')||`<li class="meta">${vide}</li>`}</ul>`;
  $('cResume').innerHTML=items.length?`<div class="resumeChiffres"><span>${u} urgent${u>1?'s':''}</span><span>${im} important${im>1?'s':''}</span><span>${r3} dans les 3 dernières heures</span></div>
   <button type="button" class="sec ico large" id="rEcouter">${ICO.son} Écouter les plus urgents</button>
   ${neufs.length?bloc('Nouveau depuis votre arrivée',neufs,''):''}
   ${MESLIEUX.length?bloc('Près de mes lieux',pres,'Rien en ce moment près de vos lieux.'):''}
   ${bloc('Les plus urgents',urg,'Rien d’urgent ni d’important en ce moment.')}
   ${trafic.length?bloc('Trafic en ce moment, signalé par les usagers',trafic.slice(0,10),''):''}
   ${pannes.length?bloc('Pannes en cours, déclarées par les habitants',pannes.slice(0,10),''):''}
   ${zonesI.length?bloc(MESLIEUX.length?'Insécurité signalée près de mes lieux':'Insécurité signalée par les habitants',zonesI,''):''}
   ${bloc('Les plus récents (3 dernières heures)',rec,'Rien de plus récent.')}${st}`:'<p class="meta">Aucune alerte ni aucun signalement pour le moment. La presse est consultée toutes les 5 minutes.</p>';
  const b=$('rEcouter');if(b)b.onclick=()=>lire(urg.length?'Les plus urgents. '+urg.slice(0,5).map(pourLire).join(' ... '):'Rien d’urgent ni d’important en ce moment.');
}
// Alertes sans lieu précis : « Tout le Gabon »
function ouvrirNational(vise,monde){
  const l=items.filter(it=>visible(it)&&(monde?it.cat==='int':it.cat!=='int'&&!(it.lieu&&LIEUX[it.lieu]))).sort((a,b)=>a.niv-b.niv||a.min-b.min);
  $('tNational').textContent=monde?'Actualité internationale':'Tout le Gabon';
  $('cNational').innerHTML=`<p class="meta">${monde?'Actualité hors du Gabon, relevée dans la presse gabonaise. Classée « Information » : elle ne déclenche pas de notification.':'Alertes et signalements qui concernent tout le pays, ou dont le lieu n’est pas précisé.'}</p><ul class="items">${l.map(ligneItem).join('')||'<li class="meta">Aucun élément.</li>'}</ul>`;
  ouvrirFeuille('sNational');
  if(vise)setTimeout(()=>{const i=l.findIndex(x=>x.id===vise);const e=$('cNational').querySelectorAll('.items > li')[i];if(e){e.scrollIntoView({block:'center'});e.classList.add('vise')}},150);
}
// ---------- Accueil ----------
// Premier écran : l'alerte la plus grave, une recherche, les thèmes avec leur nombre d'éléments, les concours.
let ACCUEIL=true,rechAccueil='';
const SVG=(d,t=24)=>`<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICA={
  sec:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M12 8v5M12 16h.01"/>',
  met:'<path d="M7 16a4 4 0 0 1-.9-7.9A6 6 0 0 1 17.6 9 3.5 3.5 0 0 1 18 16z"/><path d="M8 19l-1 2M12 19l-1 2M16 19l-1 2"/>',
  eau:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  tra:'<path d="M8 3L4 21M16 3l4 18M12 5v3M12 11v3M12 17v3"/>',
  san:'<path d="M20.8 8.6a5 5 0 0 0-8.8-3.2A5 5 0 0 0 3.2 8.6C3.2 14 12 20 12 20s8.8-6 8.8-11.4z"/><path d="M6.5 11.5h3l1.5-2.5 2 5 1.5-2.5h3"/>',
  adm:'<path d="M3 21h18M5 21V10M9.5 21V10M14.5 21V10M19 21V10M2 10l10-6 10 6z"/>',
  eco:'<path d="M4 9h16l-1.5 11h-13z"/><path d="M8.5 9l3.5-5 3.5 5"/>',
  evt:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M12 12.5l1.1 2.2 2.4.3-1.8 1.6.5 2.4-2.2-1.2-2.2 1.2.5-2.4-1.8-1.6 2.4-.3z"/>',
  int:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  aut:'<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  tel:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  concours:'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  examen:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  recrutement:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
  bourse:'<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5M22 9v6"/>',
  formation:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  resultats:'<path d="M10 6h10M10 12h10M10 18h10M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
  presse:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/>',
  infos:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  carte:'<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  loupe:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  maison:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  cloche:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>'};
const THEMES=[['sec','Sécurité'],['met','Météo'],['eau','Coupures et réseau'],['tra','Routes et transports'],['san','Santé'],['adm','Démarches'],['eco','Vie locale'],['evt','Événements'],['int','Monde']];
const THEMES_C=[['concours','Concours','#7B1FA2'],['examen','Examens','#1565C0'],['recrutement','Recrutements','#C2410C'],['bourse','Bourses','#2E7D32'],['formation','Formations','#5E35B1'],['resultats','Résultats','#6D4C41']];
const sansAccent=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const concoursOuverts=t=>concours.filter(c=>c.type===t&&(t==='resultats'?ecart(c.cree_le.slice(0,10))>-30:ouvert_(c)));
function montrerAccueil(v){
  ACCUEIL=!!v;$('accueil').hidden=!ACCUEIL;document.body.classList.toggle('surAccueil',ACCUEIL);
  if(ACCUEIL){fermerPop();rendreAccueil()}else{taille()}
}
function rendreAccueil(){
  if(!ACCUEIL)return;
  $('acEtat').textContent=$('etat').textContent;$('acEtat').className='acEtat '+($('etat').className.split(' ')[1]||'');
  // L'alerte la plus grave, puis les autres urgentes ou importantes
  const graves=items.filter(it=>it.niv<=1&&it.cat!=='int').sort((a,b)=>a.niv-b.niv||a.min-b.min);
  const g=graves[0];
  $('acAlerte').className='acAlerte '+(g?'n'+g.niv:'calme');
  $('acAlerte').innerHTML=g?`<button type="button" class="acVoir" data-acfocus="${g.id}"><span class="q">${NIV[g.niv]}, ${esc(g.lieu?nomLieu(g.lieu):'tout le Gabon')}</span><span class="t">${esc(g.titre)}</span><span class="l">${esc(CATS[g.cat]?CATS[g.cat].n:'')}, ${ago(g.min)}</span></button>${graves.length>1?`<button type="button" class="acPlus" data-acresume="1">${graves.length-1} autre${graves.length>2?'s':''} alerte${graves.length>2?'s':''} urgente${graves.length>2?'s':''} ou importante${graves.length>2?'s':''}</button>`:''}`
    :`<span class="q">Rien d’urgent en ce moment</span><span class="l">${items.length?`${items.length} élément${items.length>1?'s':''} en cours, à consulter par thème ci-dessous.`:'La presse est consultée toutes les 5 minutes.'}</span>`;
  const q=sansAccent(rechAccueil.trim());
  $('acResultats').hidden=!q;$('acThemes').hidden=!!q;
  if(q){
    const its=items.filter(it=>sansAccent(it.titre+' '+(it.lieu?nomLieu(it.lieu):'')+' '+(it.resume||'')).includes(q)).sort((a,b)=>a.niv-b.niv||a.min-b.min).slice(0,20);
    const cs=concours.filter(c=>sansAccent(c.intitule+' '+(c.organisateur||'')+' '+(c.lieu||'')).includes(q)).slice(0,10);
    $('acResultats').innerHTML=(its.length||cs.length)?`${its.length?`<h2>Alertes et signalements</h2><ul class="acListe">${its.map(it=>`<li><button type="button" data-acfocus="${it.id}"><span class="niv v${it.niv}">${NIV[it.niv]}</span><strong>${esc(it.titre)}</strong><span class="meta">${esc(it.lieu?nomLieu(it.lieu):'Tout le Gabon')}, ${ago(it.min)}</span></button></li>`).join('')}</ul>`:''}
      ${cs.length?`<h2>Concours et examens</h2><ul class="acListe">${cs.map(c=>`<li><button type="button" data-acfocus="c${c.id}"><span class="ctype t_${c.type}">${TYPES_C[c.type]}</span><strong>${esc(c.intitule)}</strong>${c.date_limite?`<span class="meta">Inscriptions jusqu’au ${jour(c.date_limite)}</span>`:''}</button></li>`).join('')}</ul>`:''}`
      :`<p class="meta acVide">Aucun résultat pour « ${esc(rechAccueil.trim())} ». Essayez un quartier, une ville ou un mot comme SEEG, route, BEPC.</p>`;
    return;
  }
  // n : éléments non consultés ; tot : total en cours. Tout consulté : une coche à la place du chiffre.
  const tuile=(attr,v,c,ico,nom,n,urg,tot=n)=>`<button type="button" class="acTuile" ${attr}="${v}" style="--c:${c}" aria-label="${esc(nom)} : ${n?`${n} à consulter`:tot?'tout consulté':'rien en cours'}${tot>n?` sur ${tot}`:''}${urg?', dont urgent ou important':''}"><span class="h"><span class="i">${SVG(ico)}</span><span class="n${n?' p'+(urg?' vite':''):' z'}">${n?n:tot?'✓':0}</span></span><span class="x">${esc(nom)}${urg?'<span class="u" aria-hidden="true"></span>':''}</span></button>`;
  $('acAlertes').innerHTML=THEMES.map(([id,nom])=>{const l=items.filter(it=>it.cat===id),nl=l.filter(it=>!LUS.has(it.id));return tuile('data-actheme',id,CATS[id].c,ICA[id],nom,nl.length,nl.some(it=>it.niv<=1),l.length)}).join('')
;
  $('acConcours').innerHTML=THEMES_C.map(([t,nom,c])=>tuile('data-acconc',t,c,ICA[t],nom,concoursOuverts(t).length,false)).join('');
}
function ouvrirTheme(cat){
  if(cat==='int'){ouvrirNational(null,true);return}
  const l=items.filter(it=>it.cat===cat).sort((a,b)=>a.niv-b.niv||a.min-b.min);
  $('tNational').textContent=CATS[cat].n;
  $('cNational').innerHTML=`${l.some(it=>it.lieu&&LIEUX[it.lieu])?`<button type="button" class="sec acSurCarte" data-surcarte="${cat}">${SVG(ICA.carte,20)} Voir uniquement ce thème sur la carte</button>`:''}<ul class="items">${l.map(ligneItem).join('')||'<li class="meta">Rien en ce moment pour ce thème.</li>'}</ul>`;
  ouvrirFeuille('sNational');
}
$('accueil').addEventListener('click',e=>{
  const f=e.target.closest('[data-acfocus]');if(f){window.saFocus(f.dataset.acfocus);return}
  if(e.target.closest('[data-acresume]')){rendreResume();ouvrirFeuille('sResume');return}
  const t=e.target.closest('[data-actheme]');if(t){ouvrirTheme(t.dataset.actheme);return}
  const c=e.target.closest('[data-acconc]');if(c){ongletActu='concours';filtreC={dom:'',type:c.dataset.acconc,suivis:false,clos:false};ouvrirActu();return}
  if(e.target.closest('[data-acnum]')){ongletActu='numeros';numeros=null;ouvrirActu();return}
  const o=e.target.closest('[data-acong]');if(o){ongletActu=o.dataset.acong;actus=null;infos=null;ouvrirActu();return}
});
$('cNational').addEventListener('click',e=>{
  const b=e.target.closest('[data-surcarte]');if(!b)return;
  const cat=b.dataset.surcarte;toutReafficher();Object.keys(filtre.cat).forEach(k=>filtre.cat[k]=k===cat);rendreFiltres();construirePoints();
  fermerFeuille();montrerAccueil(false);toast(`Carte : ${CATS[cat].n} seulement. Touchez « Filtres » pour tout réafficher.`);
});
$('acRech').oninput=e=>{rechAccueil=e.target.value;rendreAccueil()};
$('acCarte').onclick=()=>montrerAccueil(false);
$('acSignaler').onclick=()=>$('fab').click();
$('acReg').onclick=()=>$('bNotif').click();
$('acEtat').onclick=()=>{etat('Actualisation…','att');rendreAccueil();charger()};
$('bAccueil').onclick=()=>montrerAccueil(true);
$('bNational').onclick=()=>ouvrirNational();
$('bMonde').onclick=()=>ouvrirNational(null,true);
$('bResume').onclick=()=>{rendreResume();ouvrirFeuille('sResume')};
$('cResume').addEventListener('click',e=>{
  const b=e.target.closest('[data-item]');if(!b)return;
  const it=items.find(x=>x.id===b.dataset.item);if(!it)return;fermerFeuille();
  if(!visible(it)){toutReafficher();rendreFiltres();construirePoints();}
  if(!it.lieu||!LIEUX[it.lieu]){ouvrirNational(it.id,it.cat==='int');return}
  const pt=points.find(p=>p.items.includes(it));const L=LIEUX[it.lieu];const p=pr([L[1],L[2]]);
  aller(new THREE.Vector3(p.x,0,-p.y),12);if(pt)ouvrir(pt);
});

// ---------- Signaler ----------
let session=null,position=null;
SB.auth.getSession().then(({data})=>session=data.session);
SB.auth.onAuthStateChange((_e,s)=>{session=s});
function optionsLieux(vide){
  const villes=Object.entries(LIEUX).filter(([,l])=>l[3]==='ville').sort((a,b)=>a[1][0].localeCompare(b[1][0],'fr'));
  const provs=Object.entries(LIEUX).filter(([,l])=>l[3]==='province').sort((a,b)=>a[1][0].localeCompare(b[1][0],'fr'));
  const q={};Object.entries(LIEUX).filter(([,l])=>l[3]==='quartier').forEach(([id,l])=>(q[l[4]]??=[]).push([id,l]));
  return (vide?`<option value="">${vide}</option>`:'')+villes.map(([id,l])=>q[id]?`<optgroup label="${esc(l[0])}"><option value="${id}">${esc(l[0])}, toute la ville</option>${q[id].sort((a,b)=>a[1][0].localeCompare(b[1][0],'fr')).map(([qid,ql])=>`<option value="${qid}">${esc(ql[0])}</option>`).join('')}</optgroup>`:`<option value="${id}">${esc(l[0])}</option>`).join('')+(provs.length?`<optgroup label="Ailleurs, dans la province">${provs.map(([id,l])=>`<option value="${id}">${esc(l[0])}</option>`).join('')}</optgroup>`:'');
}
function remplirLieux(){
  const sel=$('fLieu'),v=sel.value;
  sel.innerHTML=optionsLieux('Choisir une ville ou un quartier');
  sel.value=v;
}
let fCat=null,fType=null,fNiv=2,fichier=null;
function rendreCats(){
  $('fCats').innerHTML=Object.entries(CATS).filter(([id])=>id!=='int'&&id!=='evt'&&id!=='met').map(([id,c])=>`<button type="button" class="cat" data-fcat="${id}" aria-pressed="${fCat===id}" style="--c:${c.c}"><span class="sw"></span>${esc(c.n)}</button>`).join('');
  $('fTypesBloc').hidden=!fCat;
  $('fTypes').innerHTML=fCat?TYPES[fCat].map(([t,n])=>`<button type="button" class="typ" data-ftype="${esc(t)}" data-sniv="${n}" aria-pressed="${fType===t}">${esc(t)}</button>`).join(''):''
  if(fCat==='sec')$('fTypes').insertAdjacentHTML('beforeend','<button type="button" class="typ insLien" data-insecu="">Vol, braquage, agression : signaler anonymement</button>');
}
function rendreNiv(){$('fNiv').innerHTML=NIV.map((t,i)=>`<button type="button" data-fniv="${i}" aria-pressed="${i===fNiv}">${t}</button>`).join('')}
rendreCats();rendreNiv();
$('fCats').addEventListener('click',e=>{const b=e.target.closest('[data-fcat]');if(!b)return;if(fCat!==b.dataset.fcat){fCat=b.dataset.fcat;fType=null}rendreCats();$('fTypesBloc').scrollIntoView({block:'nearest'})});
$('fTypes').addEventListener('click',e=>{const b=e.target.closest('[data-ftype]');if(!b)return;
  const ancien=fType;fType=b.dataset.ftype;fNiv=Number(b.dataset.sniv);rendreNiv();rendreCats();
  if(!$('fTitre').value.trim()||$('fTitre').value===ancien)$('fTitre').value=fType;});
$('fNiv').addEventListener('click',e=>{const b=e.target.closest('[data-fniv]');if(!b)return;fNiv=Number(b.dataset.fniv);rendreNiv()});
function choisirPhoto(input){
  const f=input.files&&input.files[0];input.value='';if(!f)return;
  fichier=f;$('fImg').src=URL.createObjectURL(f);$('fApercu').hidden=false;
}
$('fPhotoCam').onchange=e=>choisirPhoto(e.target);
$('fPhotoGal').onchange=e=>choisirPhoto(e.target);
$('fRetirer').onclick=()=>{fichier=null;$('fApercu').hidden=true;$('fImg').removeAttribute('src')};
function etapeSignaler(){
  const connecte=!!session,test=!!config.mode_test;
  $('fTest').hidden=!test;
  $('fSms').hidden=connecte||test;$('fForm').hidden=!(connecte||test);
  const n=(stock.get('sa_file')||[]).length;
  $('fFile').hidden=!n;$('fFile').textContent=n?`${n} signalement${n>1?'s':''} en attente d’envoi : ${n>1?'ils partiront':'il partira'} dès le retour du réseau.`:'';
}
// Axes de circulation : d'un repère (rond-point, carrefour) ou d'un quartier à un autre, dans le sens choisi
const ZONES=[['lbv','Grand Libreville',['lbv','akd','owe','ntm']],['pog','Port-Gentil',['pog']],['fcv','Franceville',['fcv','moa']],['oye','Oyem',['oye']],['lam','Lambaréné',['lam']],['mou','Mouila',['mou']]];
const villeDe=id=>{const L=LIEUX[id];return !L?null:L[3]==='ville'?id:L[4]};
function zoneDe(id){const v=villeDe(id);const z=ZONES.find(z=>z[2].includes(v));return z?z[0]:null}
let zoneAxe=stock.get('sa_zone_axe')||'lbv';
function optionsAxe(zone){
  const z=ZONES.find(x=>x[0]===zone)||ZONES[0],dans=([,l])=>z[2].includes(l[3]==='ville'?null:l[4]);
  const tri=(a,b)=>a[1][0].localeCompare(b[1][0],'fr');
  const rep=Object.entries(LIEUX).filter(([,l])=>l[3]==='repere').filter(dans).sort(tri);
  const qu=Object.entries(LIEUX).filter(([,l])=>l[3]==='quartier').filter(dans).sort(tri);
  return `<option value="">Choisir</option>${rep.length?`<optgroup label="Ronds-points et carrefours">${rep.map(([id,l])=>`<option value="${id}">${esc(l[0])}</option>`).join('')}</optgroup>`:''}${qu.length?`<optgroup label="Quartiers">${qu.map(([id,l])=>`<option value="${id}">${esc(l[0])}${z[2].length>1?', '+esc(LIEUX[l[4]][0]):''}</option>`).join('')}</optgroup>`:''}`;
}
const nomAxe=(de,a)=>`${LIEUX[de]?LIEUX[de][0]:'?'} → ${LIEUX[a]?LIEUX[a][0]:'?'}`;
function rendreAxe(){
  const de=$('aDe').value,a=$('aVers').value;
  $('aZone').innerHTML=ZONES.filter(z=>Object.values(LIEUX).some(l=>l[3]==='repere'&&z[2].includes(l[4]))||z[2].some(v=>Object.values(LIEUX).some(l=>l[3]==='quartier'&&l[4]===v))).map(z=>`<option value="${z[0]}" ${z[0]===zoneAxe?'selected':''}>${z[1]}</option>`).join('');
  $('aDe').innerHTML=optionsAxe(zoneAxe);$('aVers').innerHTML=optionsAxe(zoneAxe);
  $('aDe').value=de;$('aVers').value=a;majTexteAxe();
  const traj=(stock.get('sa_axes')||[]).filter(([d,v])=>LIEUX[d]&&LIEUX[v]);
  $('aTrajets').innerHTML=traj.length?`<p class="sousT">Vos trajets</p><div class="defile">${traj.map(([d,v])=>`<button type="button" class="typ" data-traj="${d}|${v}">${esc(nomAxe(d,v))}</button>`).join('')}</div>`:'';
}
// Recherche dans les repères et quartiers : sans accents, mots dans n'importe quel ordre, ville en cours d'abord
const plat=t=>t.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[’'\-_.,()]/g,' ').replace(/\brp\b/g,'rond point').replace(/\s+/g,' ').trim();
function chercherAxe(q){
  const mots=plat(q).split(' ').filter(Boolean),z=ZONES.find(x=>x[0]===zoneAxe)||ZONES[0];
  return Object.entries(LIEUX).filter(([,l])=>l[3]==='repere'||l[3]==='quartier').map(([id,l])=>{
    const ville=LIEUX[l[4]]?LIEUX[l[4]][0]:'',txt=plat(l[0]+' '+ville),ici=z[2].includes(l[4]);
    if(mots.length&&!mots.every(m=>txt.includes(m)))return null;
    if(!mots.length&&!ici)return null;
    const debut=mots.length&&plat(l[0]).startsWith(mots[0])?0:1;
    return {id,nom:l[0],ville,type:l[3],rang:(ici?0:10)+(l[3]==='repere'?0:2)+debut};
  }).filter(Boolean).sort((a,b)=>a.rang-b.rang||a.nom.localeCompare(b.nom,'fr')).slice(0,40);
}
function majTexteAxe(seul){(seul?[seul]:['aDe','aVers']).forEach(k=>{const id=$(k).value;$(k+'Q').value=id&&LIEUX[id]?LIEUX[id][0]:''})}
function listeAxe(k){
  const q=$(k+'Q').value,L=$(k+'L'),r=chercherAxe(q===($(k).value&&LIEUX[$(k).value]?LIEUX[$(k).value][0]:null)?'':q);
  L.innerHTML=r.length?r.map((x,i)=>`<li role="option" id="${k}o${i}" data-choix="${x.id}"><span class="pastille ${x.type}"></span><span><strong>${esc(x.nom)}</strong><small>${x.type==='repere'?'Repère':'Quartier'}, ${esc(x.ville)}</small></span></li>`).join(''):`<li class="vide">Aucun résultat. Essayez un autre mot, ou proposez le repère manquant plus bas.</li>`;
  L.hidden=false;$(k+'Q').setAttribute('aria-expanded','true');L._actif=-1;
}
function fermerListeAxe(k){$(k+'L').hidden=true;$(k+'Q').setAttribute('aria-expanded','false')}
function choisirAxe(k,id){
  const z=zoneDe(id);
  if(z&&z!==zoneAxe){const autre=k==='aDe'?'aVers':'aDe',garde=$(autre).value&&zoneDe($(autre).value)===z?$(autre).value:'';zoneAxe=z;stock.set('sa_zone_axe',z);rendreAxe();$(autre).value=garde}
  $(k).value=id;majTexteAxe(k);fermerListeAxe(k);$('aMsg').textContent='';
  if(k==='aDe'&&!$('aVers').value)$('aVersQ').focus();
}
['aDe','aVers'].forEach(k=>{
  const Q=$(k+'Q'),L=$(k+'L');
  Q.addEventListener('focus',()=>{Q.select();listeAxe(k)});
  Q.addEventListener('input',()=>listeAxe(k));
  Q.addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement!==Q){fermerListeAxe(k);majTexteAxe(k)}},180));
  Q.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!L.hidden){e.preventDefault();e.stopPropagation();fermerListeAxe(k);majTexteAxe(k);return}
    const o=[...L.querySelectorAll('[data-choix]')];if(!o.length)return;
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();L._actif=(L._actif+(e.key==='ArrowDown'?1:-1)+o.length)%o.length;o.forEach((x,i)=>x.classList.toggle('actif',i===L._actif));Q.setAttribute('aria-activedescendant',o[L._actif].id);o[L._actif].scrollIntoView({block:'nearest'})}
    else if(e.key==='Enter'){e.preventDefault();choisirAxe(k,(o[L._actif]||o[0]).dataset.choix)}
    else if(e.key==='Escape'&&!L.hidden){e.stopPropagation();fermerListeAxe(k);majTexteAxe()}
  });
  L.addEventListener('pointerdown',e=>e.preventDefault());
  L.addEventListener('click',e=>{const li=e.target.closest('[data-choix]');if(li)choisirAxe(k,li.dataset.choix)});
});
function axeChoisi(){const d=$('aDe').value,a=$('aVers').value;return d&&a&&d!==a?[d,a]:null}
async function declarerTrafic(type,de,a){
  const {data,error}=await SB.rpc('declarer_trafic',{p_type:type,p_de:de,p_a:a,p_appareil:APPAREIL});
  if(error||!data||!data.ok){toast(data&&data.erreur==='limite'?'Trop de déclarations en peu de temps. Réessayez plus tard.':data&&data.erreur==='distance'?'Ces deux points sont trop éloignés pour un même axe.':'Le signalement n’a pas pu être envoyé.');return false}
  if(connus)connus.add('p'+type+'_'+de+'_'+a);monEnvoi=Date.now();
  const traj=(stock.get('sa_axes')||[]).filter(([d,v])=>!(d===de&&v===a));traj.unshift([de,a]);stock.set('sa_axes',traj.slice(0,4));
  try{PONT&&PONT.jaiDeclare&&PONT.jaiDeclare(type+'_'+de+'_'+a)}catch(e){}
  toast(`${PANNES[type][1]} signalé${type==='route_bloquee'||type==='route_inondee'?'e':''} : ${nomAxe(de,a)}. Merci.`);await chargerMesPannes();charger();return true;
}
function lieuPanne(){return $('pLieu')&&$('pLieu').value||stock.get('sa_dernier_lieu')||MESLIEUX[0]||''}
function rendrePannes(){
  const v=lieuPanne();
  $('pLieu').innerHTML=(MESLIEUX.length?`<optgroup label="Mes lieux">${MESLIEUX.filter(id=>LIEUX[id]).map(id=>`<option value="${id}">${esc(nomLieu(id))}</option>`).join('')}</optgroup>`:'')+optionsLieux('Choisir votre quartier ou votre ville');
  $('pLieu').value=v;
  const bt=([k,[c]])=>{const j=mesPannes.find(p=>p.type===k);return `<button type="button" class="typ" data-ptype="${k}" aria-pressed="${!!j}">${c}${j?' (signalé)':''}</button>`};
  $('pBoutons').innerHTML=Object.entries(PANNES).filter(([k])=>!TRAFIC(k)).map(bt).join('');
  $('tBoutons').innerHTML=Object.entries(PANNES).filter(([k])=>TRAFIC(k)).map(bt).join('');
  rendreAxe();
  $('pMiennes').innerHTML=mesPannes.length?mesPannes.map(p=>`<span class="ligneP"><span>${PANNES[p.type]?PANNES[p.type][1]:p.type}, ${esc(p.a_id?nomAxe(p.lieu_id,p.a_id):nomLieu(p.lieu_id))}, depuis ${heure(p.debut)}</span><button type="button" class="vu" data-finpanne="${p.type}">${TRAFIC(p.type)?'C’est fini':'C’est revenu'}</button></span>`).join(''):'';
}
async function clicPanne(e){
  const b=e.target.closest('[data-ptype]');if(!b)return;
  if(mesPannes.find(p=>p.type===b.dataset.ptype)){toast(TRAFIC(b.dataset.ptype)?'Déjà signalé. Touchez « C’est fini » quand la route est dégagée.':'Déjà déclarée. Touchez « C’est revenu » quand le service est rétabli.');return}
  if(TRAFIC(b.dataset.ptype)&&modeRoute==='axe'){
    const ax=axeChoisi();
    if(!ax){$('aMsg').textContent=$('aDe').value&&$('aDe').value===$('aVers').value?'Le départ et l’arrivée doivent être différents.':'Choisissez d’où et vers où vous roulez.';return}
    $('aMsg').textContent='';b.disabled=true;await declarerTrafic(b.dataset.ptype,ax[0],ax[1]);b.disabled=false;return;
  }
  if(!$('pLieu').value){$('pMsg').textContent='Choisissez d’abord votre quartier ou votre ville.';$('pLieu').focus();return}
  $('pMsg').textContent='';b.disabled=true;await declarerPanne(b.dataset.ptype,$('pLieu').value);b.disabled=false;
}
let modeRoute=stock.get('sa_mode_route')||'axe';
function rendreModeRoute(){$('aBloc').hidden=modeRoute!=='axe';document.querySelectorAll('[data-mroute]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mroute===modeRoute));$('tAide').textContent=modeRoute==='axe'?'Choisissez le tronçon et le sens, puis le problème.':'Le problème sera placé sur le quartier choisi plus haut.'}
document.querySelectorAll('[data-mroute]').forEach(b=>b.onclick=()=>{modeRoute=b.dataset.mroute;stock.set('sa_mode_route',modeRoute);rendreModeRoute()});
$('aZone').onchange=e=>{zoneAxe=e.target.value;stock.set('sa_zone_axe',zoneAxe);$('aDe').value='';$('aVers').value='';rendreAxe()};
$('aInverser').onclick=()=>{const d=$('aDe').value;$('aDe').value=$('aVers').value;$('aVers').value=d;majTexteAxe()};
$('aTrajets').onclick=e=>{const b=e.target.closest('[data-traj]');if(!b)return;const [d,v]=b.dataset.traj.split('|');const z=zoneDe(d);if(z&&z!==zoneAxe){zoneAxe=z;rendreAxe()}$('aDe').value=d;$('aVers').value=v;majTexteAxe();$('aMsg').textContent=''};
$('aProposer').onclick=()=>{
  const nom=$('aNomRep').value.trim();
  if(nom.length<3){$('aMsgRep').textContent='Écrivez le nom du rond-point ou du carrefour.';return}
  if(!navigator.geolocation){$('aMsgRep').textContent='Position indisponible sur cet appareil.';return}
  $('aMsgRep').textContent='Recherche de votre position…';
  navigator.geolocation.getCurrentPosition(async q=>{
    const {data}=await SB.rpc('proposer_repere',{p_nom:nom,p_lat:q.coords.latitude,p_lon:q.coords.longitude,p_appareil:APPAREIL});
    if(data&&data.ok){$('aNomRep').value='';$('aMsgRep').textContent='Merci. Le repère apparaîtra dans la liste dès que la modération l’aura vérifié.'}
    else $('aMsgRep').textContent=data&&data.erreur==='limite'?'Vous avez déjà fait plusieurs propositions aujourd’hui.':'La proposition n’a pas pu être envoyée.';
  },()=>{$('aMsgRep').textContent='Position refusée ou introuvable. Placez-vous au carrefour et réessayez.'},{enableHighAccuracy:true,timeout:15000});
};
$('pBoutons').addEventListener('click',clicPanne);$('tBoutons').addEventListener('click',clicPanne);
$('fab').onclick=()=>{$('fMsg').textContent='';$('pMsg').textContent='';$('aMsg').textContent='';etapeSignaler();rendrePannes();rendreModeRoute();chargerMesPannes();ouvrirFeuille('sSignaler')};
let tel='';
$('fEnvoyerCode').onclick=async()=>{
  const n=$('fTel').value.replace(/\D/g,'').replace(/^241/,'').replace(/^0/,'');
  if(n.length<7){$('fMsgSms').textContent='Numéro incomplet.';return}
  tel='+241'+n;$('fMsgSms').textContent='Envoi du code…';
  const {error}=await SB.auth.signInWithOtp({phone:tel});
  if(error){$('fMsgSms').textContent='Le code n’a pas pu être envoyé. Réessayez dans une minute.';return}
  $('fMsgSms').textContent='Code envoyé par SMS au '+tel+'.';$('fCodeBloc').hidden=false;$('fCode').focus();
};
$('fValiderCode').onclick=async()=>{
  const {data,error}=await SB.auth.verifyOtp({phone:tel,token:$('fCode').value.trim(),type:'sms'});
  if(error){$('fMsgSms').textContent='Code incorrect ou expiré.';return}
  session=data.session;etapeSignaler();
};
$('fPosition').onclick=()=>{
  if(!navigator.geolocation){$('fPosTxt').textContent='Position indisponible sur cet appareil.';return}
  $('fPosTxt').textContent='Recherche de votre position…';
  navigator.geolocation.getCurrentPosition(p=>{
    position={lat:p.coords.latitude,lon:p.coords.longitude};
    if(dansProvince(position.lon,position.lat)<0){position=null;$('fPosTxt').textContent='Vous semblez hors du Gabon. Choisissez une ville.';return}
    $('fLieu').value='';$('fPosTxt').textContent=`Position trouvée (précision ${Math.round(p.coords.accuracy)} m).`;
  },()=>{$('fPosTxt').textContent='Position refusée ou introuvable. Choisissez une ville.'},{enableHighAccuracy:true,timeout:15000});
};
$('fLieu').onchange=()=>{if($('fLieu').value){position=null;$('fPosTxt').textContent=''}};

// ---------- Insécurité : signaler des faits, jamais des personnes ----------
const ins={type:null,lieu:'',pos:null,jour:0,date:'',tranche:null,role:null};
const trancheMaintenant=()=>{const h=new Date().getHours();return h>=5&&h<12?'matin':h>=12&&h<18?'apres_midi':h>=18&&h<22?'soir':'nuit'};
const dateLocale=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
function optionsIns(){
  const tri=(a,b)=>a[1][0].localeCompare(b[1][0],'fr');
  const villes=Object.entries(LIEUX).filter(([,l])=>l[3]==='ville').sort(tri);
  const sous={};Object.entries(LIEUX).filter(([,l])=>l[3]==='quartier'||l[3]==='repere').forEach(([id,l])=>(sous[l[4]]??=[]).push([id,l]));
  return '<option value="">Choisir le quartier ou le lieu</option>'+villes.map(([id,l])=>{const s=(sous[id]||[]).sort(tri);
    return s.length?`<optgroup label="${esc(l[0])}">${s.map(([sid,sl])=>`<option value="${sid}">${esc(sl[0])}</option>`).join('')}<option value="${id}">${esc(l[0])}, sans plus de précision</option></optgroup>`:`<option value="${id}">${esc(l[0])}</option>`}).join('');
}
function numerosPolice(){
  const l=(numeros&&numeros.length?numeros:stock.get('sa_numeros'))||[];
  const p=l.filter(x=>x.categorie==='securite'&&!x.lieu_id).slice(0,2),s=l.find(x=>x.numero==='1488');
  return (p.length?p:[{numero:'177'}]).map((x,i)=>({nom:i?'Police, autre n°':'Police',numero:x.numero})).concat(s?[{nom:'Blessé',numero:'1488'}]:[]);
}
function rendreInsecu(){
  $('iAppels').innerHTML=numerosPolice().map(x=>`<a class="appel" href="tel:${esc(String(x.numero).replace(/\s/g,''))}" aria-label="Appeler ${esc(x.nom)}, ${esc(x.numero)}"><span>${esc(x.nom)}</span>${esc(x.numero)}</a>`).join('');
  $('iTypes').innerHTML=Object.entries(INS_T).map(([k,t])=>`<button type="button" class="typ" data-itype="${k}" aria-pressed="${ins.type===k}">${t}</button>`).join('');
  $('iJour').innerHTML=[[0,'Aujourd’hui'],[1,'Hier'],[2,'Un autre jour']].map(([v,t])=>`<button type="button" data-ijour="${v}" aria-pressed="${ins.jour===v}" style="flex:1">${t}</button>`).join('');
  $('iDateBloc').hidden=ins.jour!==2;
  $('iTranche').innerHTML=Object.entries(TRANCHE).map(([k,t])=>`<button type="button" data-itranche="${k}" aria-pressed="${ins.tranche===k}" style="flex:1">${t}</button>`).join('');
  $('iRole').innerHTML=[['victime','J’en suis victime'],['temoin','J’en suis témoin']].map(([k,t])=>`<button type="button" data-irole="${k}" aria-pressed="${ins.role===k}" style="flex:1">${t}</button>`).join('');
}
async function ouvrirInsecu(lieu){
  Object.assign(ins,{type:null,lieu:lieu||'',pos:null,jour:0,date:'',tranche:trancheMaintenant(),role:null});
  $('iLieu').innerHTML=optionsIns();$('iLieu').value=ins.lieu;$('iPosTxt').textContent='';$('iDesc').value='';$('iMsg').textContent='';
  const auj=new Date();$('iDate').max=dateLocale(auj);$('iDate').min=dateLocale(new Date(auj.getTime()-30*864e5));$('iDate').value='';
  $('iForm').hidden=false;$('iFait').hidden=true;
  rendreInsecu();ouvrirFeuille('sInsecu');
  if(!numeros){try{const {data}=await SB.from('numeros').select('id,nom,numero,categorie,lieu_id,precision,source,verifie,ordre').eq('visible',true).order('ordre');if(data){numeros=data;stock.set('sa_numeros',data);rendreInsecu()}}catch(e){}}
}
$('bInsecu').onclick=()=>ouvrirInsecu();
document.addEventListener('click',e=>{const b=e.target.closest('[data-insecu]');if(b)ouvrirInsecu(b.dataset.insecu)});
// Retirer son propre signalement d'insécurité (seul le téléphone qui l'a envoyé peut le faire)
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-retirerfait]');if(!b)return;
  if(!confirm('Retirer ce signalement ? Il disparaîtra de la carte pour tout le monde.'))return;
  const id=Number(b.dataset.retirerfait);b.disabled=true;
  try{
    const {data,error}=await SB.rpc('retirer_fait',{p_id:id,p_appareil:APPAREIL});
    if(error)throw error;
    stock.set('sa_mesfaits',(stock.get('sa_mesfaits')||[]).filter(x=>x!==id));
    if(data&&data.ok){toast('Signalement retiré.');const x=document.querySelector('#pop .x');if(x)x.click();rechargerBientot()}
    else toast('Ce signalement n’existe plus ou ne vient pas de ce téléphone.');
  }catch(err){b.disabled=false;toast('Pas de connexion. Réessayez quand le réseau revient.')}
});
// iPhone : empêcher le zoom automatique de Safari sur les champs (le pincement reste possible)
if(/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)){
  document.documentElement.classList.add('ios');
  const v=document.querySelector('meta[name=viewport]');if(v&&!/maximum-scale/.test(v.content))v.content+=',maximum-scale=1';
}
$('sInsecu').addEventListener('click',e=>{
  const b=e.target.closest('[data-itype],[data-ijour],[data-itranche],[data-irole]');if(!b)return;const d=b.dataset;
  if(d.itype)ins.type=d.itype;if(d.ijour)ins.jour=Number(d.ijour);if(d.itranche)ins.tranche=d.itranche;if(d.irole)ins.role=d.irole;
  rendreInsecu();if(d.ijour==='2')$('iDate').focus();
});
$('iLieu').onchange=()=>{ins.lieu=$('iLieu').value;if(ins.lieu){ins.pos=null;$('iPosTxt').textContent=''}};
$('iPosition').onclick=()=>{
  if(!navigator.geolocation){$('iPosTxt').textContent='Position indisponible sur cet appareil. Choisissez le lieu.';return}
  $('iPosTxt').textContent='Recherche de votre position…';
  navigator.geolocation.getCurrentPosition(p=>{
    const q={lat:p.coords.latitude,lon:p.coords.longitude};
    if(dansProvince(q.lon,q.lat)<0){$('iPosTxt').textContent='Vous semblez hors du Gabon. Choisissez le lieu.';return}
    ins.pos=q;ins.lieu='';$('iLieu').value='';
    $('iPosTxt').textContent='Position trouvée. Le fait sera rattaché au quartier ou au repère le plus proche, jamais à votre position exacte.';
  },()=>{$('iPosTxt').textContent='Position refusée ou introuvable. Choisissez le lieu.'},{enableHighAccuracy:false,timeout:15000});
};
const ERR_INS={appareil:'Envoi impossible depuis cet appareil.',champs:'Complétez les choix ci-dessus.',date:'La date doit être comprise dans les 30 derniers jours.',description:'Retirez les numéros, adresses e-mail et liens des précisions.',lieu:'Indiquez le quartier ou utilisez votre position.',limite:'Vous avez déjà envoyé 3 signalements aujourd’hui. Réessayez demain.'};
$('iEnvoyer').onclick=async()=>{
  const m=$('iMsg'),desc=$('iDesc').value.trim();
  const jour=ins.jour===2?$('iDate').value:dateLocale(new Date(Date.now()-ins.jour*864e5));
  if(!ins.type){m.textContent='Choisissez ce qui s’est passé.';return}
  if(!ins.lieu&&!ins.pos){m.textContent=ERR_INS.lieu;$('iLieu').focus();return}
  if(!jour){m.textContent='Choisissez la date.';$('iDate').focus();return}
  if(!ins.tranche){m.textContent='Indiquez le moment de la journée.';return}
  if(!ins.role){m.textContent='Indiquez si vous êtes victime ou témoin.';return}
  if(/\d[\d .-]{6,}\d/.test(desc)||desc.includes('@')||/https?:\/\/|www\./i.test(desc)){m.textContent=ERR_INS.description;$('iDesc').focus();return}
  m.textContent='Envoi…';$('iEnvoyer').disabled=true;
  try{
    const {data,error}=await SB.rpc('signaler_insecurite',{p_type:ins.type,p_lieu_id:ins.lieu||null,p_lat:ins.pos?ins.pos.lat:null,p_lon:ins.pos?ins.pos.lon:null,p_moment:jour,p_tranche:ins.tranche,p_role:ins.role,p_description:desc||null,p_appareil:APPAREIL});
    if(error)throw error;
    if(!data||!data.ok){m.textContent=ERR_INS[data&&data.erreur]||'Envoi impossible pour le moment.';return}
    if(data.id){if(connus)connus.add('f'+data.id);stock.set('sa_mesfaits',[...(stock.get('sa_mesfaits')||[]),data.id].slice(-50))}
    m.textContent='';$('iForm').hidden=true;$('iFait').hidden=false;
    $('iFaitLieu').textContent=data.lieu_id&&LIEUX[data.lieu_id]?`Lieu retenu : ${nomLieu(data.lieu_id)}.`:'';
    $('iPlainte').hidden=ins.role!=='victime';
    $('iFait').querySelector('.prim').focus();
    rechargerBientot();
  }catch(e){m.textContent='Pas de connexion. Réessayez quand le réseau revient.'}
  finally{$('iEnvoyer').disabled=false}
};
$('iAutre').onclick=()=>ouvrirInsecu();
async function compresser(f){
  const img=await createImageBitmap(f);const r=Math.min(1,1600/Math.max(img.width,img.height));
  const c=document.createElement('canvas');c.width=Math.round(img.width*r);c.height=Math.round(img.height*r);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',.8);
}
const ERREURS={connexion:'Connectez-vous avec votre numéro pour publier.',limite:'Vous avez envoyé beaucoup de signalements. Réessayez dans une heure.',lieu:'Indiquez une ville ou utilisez votre position.',titre:'Le titre doit faire entre 3 et 120 caractères.',description:'La description est trop longue.',photo:'La photo n’a pas été acceptée.',categorie:'Choisissez une catégorie.',type:'Choisissez le type de problème.'};
class Reseau extends Error{}
async function envoyer(d){
  let photo=null;
  try{
    if(d.photo){
      const blob=await (await fetch(d.photo)).blob();
      photo=`signalements/${(crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2)).replace(/[^A-Za-z0-9-]/g,'')}.jpg`;
      const up=await SB.storage.from('photos').upload(photo,blob,{contentType:'image/jpeg'});
      if(up.error)throw up.error;
    }
    const {data,error}=await SB.rpc('deposer_signalement_v2',{p_categorie:d.cat,p_type:d.type,p_niveau:d.niv,p_titre:d.titre,p_description:d.desc,
      p_lieu_id:d.lieu,p_lat:d.lat,p_lon:d.lon,p_photo:photo,p_appareil:APPAREIL});
    if(error)throw error;
    return data;
  }catch(e){
    const m=String(e&&(e.message||e));
    if(!navigator.onLine||/fetch|network|Failed|timeout|Load failed/i.test(m))throw new Reseau(m);
    throw e;
  }
}
let vidage=false;
async function viderFile(){
  if(vidage||!navigator.onLine)return;const file=stock.get('sa_file')||[];if(!file.length)return;
  vidage=true;const reste=[];let ok=0;
  for(const d of file){
    try{const r=await envoyer(d);if(r&&r.ok)ok++;else if(r&&r.erreur==='limite')reste.push(d)}
    catch(e){if(e instanceof Reseau)reste.push(d)}
  }
  stock.set('sa_file',reste);vidage=false;
  if(ok){toast(`${ok} signalement${ok>1?'s':''} en attente ${ok>1?'ont été envoyés':'a été envoyé'}.`);charger()}
}
$('fEnvoyer').onclick=async()=>{
  const msg=$('fMsg'),titre=$('fTitre').value.trim();
  if(!fCat){msg.textContent=ERREURS.categorie;$('fCats').scrollIntoView({block:'center'});return}
  if(!fType){msg.textContent=ERREURS.type;$('fTypesBloc').scrollIntoView({block:'center'});return}
  if(titre.length<3){msg.textContent=ERREURS.titre;return}
  if(!position&&!$('fLieu').value){msg.textContent=ERREURS.lieu;return}
  $('fEnvoyer').disabled=true;msg.textContent='Envoi en cours…';
  const d={cat:fCat,type:fType,niv:fNiv,titre,desc:$('fDesc').value.trim()||null,lieu:position?null:$('fLieu').value,lat:position?position.lat:null,lon:position?position.lon:null,photo:null,quand:Date.now()};
  const reinit=()=>{$('fTitre').value='';$('fDesc').value='';fichier=null;$('fApercu').hidden=true;position=null;$('fPosTxt').textContent='';fCat=null;fType=null;fNiv=2;rendreCats();rendreNiv()};
  try{
    if(fichier)d.photo=await compresser(fichier);
    const r=await envoyer(d);
    if(!r.ok){msg.textContent=ERREURS[r.erreur]||'Le signalement n’a pas pu être envoyé.';return}
    monEnvoi=Date.now();fermerFeuille();reinit();toast(`Signalement ${r.reference} envoyé. Il reste « en vérification » jusqu’à confirmation.`);charger();
  }catch(e){
    if(e instanceof Reseau){
      const file=stock.get('sa_file')||[];file.push(d);stock.set('sa_file',file);
      if((stock.get('sa_file')||[]).length!==file.length&&d.photo){d.photo=null;file[file.length-1]=d;stock.set('sa_file',file)}
      fermerFeuille();reinit();toast('Pas de réseau : le signalement est gardé sur le téléphone et partira tout seul dès le retour du réseau.');
    }else msg.textContent='Le signalement n’a pas pu être envoyé. Réessayez.';
  }finally{$('fEnvoyer').disabled=false}
};

// ---------- Actualités et concours ----------
let ongletActu='concours',filtreC={dom:'',type:'',suivis:false,clos:false},rechercheA='';
const jour=d=>{const x=new Date(d+'T00:00:00');return x.toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short',year:'numeric'})};
const ecart=d=>{const a=new Date(d+'T00:00:00'),b=new Date();b.setHours(0,0,0,0);return Math.round((a-b)/864e5)};
function suivis(){return stock.get('sa_suivis')||{}}
function majSuivis(){
  const s=suivis();let change=false;
  concours.forEach(c=>{if(s[c.id]&&(s[c.id].date_limite!==c.date_limite||s[c.id].date_epreuve!==c.date_epreuve||s[c.id].intitule!==c.intitule)){s[c.id]={intitule:c.intitule,date_limite:c.date_limite,date_epreuve:c.date_epreuve};change=true}});
  if(change)stock.set('sa_suivis',s);
  if(PONT&&PONT.suivre)try{PONT.suivre(JSON.stringify(Object.entries(s).map(([id,v])=>Object.assign({id:Number(id)},v))))}catch(e){}
}
function ouvert_(c){const d=c.date_limite||c.date_epreuve;return !d||ecart(d)>=0}
function triConcours(l){
  const rang=c=>c.date_limite&&ecart(c.date_limite)>=0?0:c.date_epreuve&&ecart(c.date_epreuve)>=0?1:!c.date_limite&&!c.date_epreuve?2:3;
  return l.slice().sort((a,b)=>rang(a)-rang(b)||((a.date_limite||a.date_epreuve||'9')<(b.date_limite||b.date_epreuve||'9')?-1:1)||(b.cree_le>a.cree_le?1:-1));
}
function carteConcours(c,suivi){
  const L=c.date_limite?ecart(c.date_limite):null,E=c.date_epreuve?ecart(c.date_epreuve):null;
  const lim=c.date_limite?(L<0?`<span class="clos">Inscriptions closes depuis le ${jour(c.date_limite)}</span>`:`<span class="${L<=3?'proche':''}">Inscriptions jusqu’au ${jour(c.date_limite)} (${L===0?'dernier jour':L===1?'demain':'J-'+L})</span>`):'';
  const epr=c.date_epreuve?`<span>${c.type==='examen'?'Examen':'Épreuves'} ${E<0?'passées le':'le'} ${jour(c.date_epreuve)}${E>=0&&E<=7?` (${E===0?'aujourd’hui':'J-'+E})`:''}</span>`:'';
  const fiab=c.fiabilite==='officiel'?`Publié par ${esc(c.organisateur||c.source_nom)}, officiel`:c.fiabilite==='verifie'?'Vérifié par la modération':`D’après ${esc(c.source_nom||'la presse')} : informations à vérifier auprès de l’organisateur`;
  const infos=[['Conditions',c.conditions],['Pièces à fournir',c.pieces],['Frais',c.frais],['Dépôt ou inscription',c.lieu_depot],['Contact',c.contact],['Détails',c.details]].filter(x=>x[1]);
  return `<li class="conc" data-conc="${c.id}"><div class="ctete"><span class="ctype t_${c.type}">${TYPES_C[c.type]}</span><span class="meta">${esc(DOMS[c.domaine]||'')}</span></div>
   <strong>${esc(c.intitule)}</strong>${c.organisateur?`<span class="meta">${esc(c.organisateur)}</span>`:''}
   <span class="dates">${lim}${epr}${c.lieu?`<span>Lieu : ${esc(c.lieu)}</span>`:''}${!lim&&!epr&&c.type!=='resultats'?'<span class="meta">Dates non communiquées</span>':''}</span>
   ${infos.length?`<details><summary>Conditions et démarches</summary><dl>${infos.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></details>`:''}
   <span class="meta">${fiab}</span>
   <span class="act">${c.lien?`<a href="${esc(c.lien)}" target="_blank" rel="noopener">Site officiel</a>`:''}${c.source_url?`<a href="${esc(c.source_url)}" target="_blank" rel="noopener">Lire l’article</a>`:''}
   ${c.type!=='resultats'&&ouvert_(c)?`<button type="button" class="vu" data-suivre="${c.id}" aria-pressed="${!!suivi}">${suivi?'Suivi : rappels J-3 et J-1':'Suivre ce concours'}</button>`:''}</span></li>`;
}
function rendreActu(){
  $('aOnglets').innerHTML=[['concours',`Concours (${concours.filter(ouvert_).length})`],['actus','Actualités'],['infos','Infos pratiques'],['numeros','Numéros utiles']].map(([k,t])=>`<button type="button" class="typ" data-ong="${k}" aria-pressed="${k===ongletActu}">${t}</button>`).join('');
  if(ongletActu==='infos'||ongletActu==='numeros'){rendrePratique();return}
  if(ongletActu==='concours'){
    const s=suivis();
    let l=concours.filter(c=>(!filtreC.dom||c.domaine===filtreC.dom)&&(!filtreC.type||c.type===filtreC.type)&&(!filtreC.suivis||s[c.id])&&(filtreC.clos||ouvert_(c)||c.type==='resultats'));
    l=triConcours(l);
    const doms=[...new Set(concours.map(c=>c.domaine))];
    const chip=(attr,v,t,on)=>`<button type="button" class="typ" ${attr}="${v}" aria-pressed="${on}">${t}</button>`;
    $('cActu').innerHTML=`<div class="defile">${chip('data-cdom','','Tous les domaines',!filtreC.dom)}${Object.keys(DOMS).filter(d=>doms.includes(d)).map(d=>chip('data-cdom',d,DOMS[d],filtreC.dom===d)).join('')}</div>
     <div class="defile">${chip('data-ctype','','Tout',!filtreC.type)}${Object.entries(TYPES_C).map(([k,t])=>chip('data-ctype',k,t,filtreC.type===k)).join('')}</div>
     <div class="defile">${chip('data-csuivis','1','Mes concours suivis',filtreC.suivis)}${chip('data-cclos','1','Afficher les concours clos',filtreC.clos)}</div>
     <ul class="liste">${l.map(c=>carteConcours(c,s[c.id])).join('')||`<li class="meta vide">${concours.length?'Aucun concours ne correspond à ces filtres.':'Aucun concours à venir pour le moment. La presse est lue toutes les 5 minutes, et les organismes partenaires (ministères, Douanes, Police, Gendarmerie, écoles) pourront publier ici leurs avis officiels.'}</li>`}</ul>`;
  }else{
    if(!actus){$('cActu').innerHTML='<p class="meta">Chargement…</p>';chargerActus();return}
    const q=rechercheA.trim().toLowerCase();
    const l=actus.filter(a=>!q||(a.titre+' '+a.source_nom).toLowerCase().includes(q));
    $('cActu').innerHTML=`<label class="champ">Rechercher<input id="aRech" type="search" value="${esc(rechercheA)}" placeholder="Ex. SEEG, concours, Port-Gentil"></label>
     <ul class="liste">${l.map(a=>`<li class="actu"><span class="meta">${esc(a.source_nom||'Presse')}, ${ago(minutes(new Date(a.publie_le||a.vu_le).getTime()))}${a.retenu?' · repris dans l’application':''}</span><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.titre)}</a></li>`).join('')||'<li class="meta vide">Aucun article.</li>'}</ul>
     <p class="meta">Titres des articles publiés par la presse gabonaise ces 14 derniers jours. Touchez un titre pour lire l’article sur le site du journal.</p>`;
    $('aRech').oninput=e=>{rechercheA=e.target.value;const pos=e.target.selectionStart;rendreActu();$('aRech').focus();$('aRech').setSelectionRange(pos,pos)};
  }
}
let villeInfos='';
async function rendrePratique(){
  if(ongletActu==='infos'){
    if(!infos){$('cActu').innerHTML='<p class="meta">Chargement…</p>';const {data}=await SB.from('infos_pratiques').select('id,type,titre,texte,lieu_id,valide_du,valide_au,source_nom').order('valide_du',{ascending:false}).limit(200);infos=data||[];if(ongletActu!=='infos')return}
    const villeDe=id=>LIEUX[id]&&LIEUX[id][3]==='quartier'?LIEUX[id][4]:id;
    if(villeInfos===''&&MESLIEUX[0])villeInfos=villeDe(MESLIEUX[0]);
    const l=infos.filter(x=>!villeInfos||!x.lieu_id||villeDe(x.lieu_id)===villeInfos);
    const villes=[...new Set(infos.filter(x=>x.lieu_id).map(x=>villeDe(x.lieu_id)))].filter(id=>LIEUX[id]);
    $('cActu').innerHTML=`<label class="champ">Ville<select id="iVille"><option value="">Toutes les villes</option>${villes.map(id=>`<option value="${id}" ${id===villeInfos?'selected':''}>${esc(LIEUX[id][0])}</option>`).join('')}</select></label>
     ${Object.entries(INFOS_T).map(([k,t])=>{const g=l.filter(x=>x.type===k);return g.length?`<h3>${t}</h3><ul class="liste">${g.map(x=>`<li class="actu"><strong>${esc(x.titre)}</strong>${x.texte?`<span class="desc">${esc(x.texte)}</span>`:''}<span class="meta">${x.lieu_id?esc(nomLieu(x.lieu_id))+', ':''}${x.valide_du===x.valide_au?'le '+jour(x.valide_du):`du ${jour(x.valide_du)} au ${jour(x.valide_au)}`}${x.source_nom?', '+esc(x.source_nom):''}</span></li>`).join('')}</ul>`:''}).join('')||'<p class="meta vide">Aucune information pratique pour le moment. Les pharmacies de garde, l’état des routes et les horaires du train seront publiés ici par la modération et les organismes partenaires.</p>'}`;
    $('iVille').onchange=e=>{villeInfos=e.target.value;rendrePratique()};
  }else{
    if(!numeros){$('cActu').innerHTML='<p class="meta">Chargement…</p>';const {data}=await SB.from('numeros').select('id,nom,numero,categorie,lieu_id,precision,source,verifie,ordre').eq('visible',true).order('ordre');numeros=data||[];stock.set('sa_numeros',numeros);if(ongletActu!=='numeros')return}
    const l=numeros.length?numeros:(stock.get('sa_numeros')||[]);
    $('cActu').innerHTML=`<p class="avert">En cas de danger immédiat, appelez directement les secours.</p>${Object.entries(NUM_T).map(([k,t])=>{const g=l.filter(x=>x.categorie===k);return g.length?`<h3>${t}</h3><ul class="liste">${g.map(x=>`<li class="num"><div><strong>${esc(x.nom)}</strong>${x.precision||x.lieu_id?`<span class="meta">${esc([x.lieu_id?nomLieu(x.lieu_id):'',x.precision].filter(Boolean).join(', '))}</span>`:''}${x.verifie?'':'<span class="meta">Numéro à confirmer</span>'}</div><a class="appel" href="tel:${esc(x.numero.replace(/\s/g,''))}" aria-label="Appeler ${esc(x.nom)}, ${esc(x.numero)}">${esc(x.numero)}</a></li>`).join('')}</ul>`:''}).join('')||'<p class="meta vide">Aucun numéro pour le moment.</p>'}
     <p class="meta">Numéros relevés dans des sources publiques (ministères, presse gabonaise). Ceux qui portent la mention « à confirmer » n’ont pas encore été vérifiés par la modération.</p>`;
  }
}
async function chargerActus(){
  const {data,error}=await SB.from('articles_vus').select('url,titre,source_nom,publie_le,retenu,vu_le').order('vu_le',{ascending:false}).limit(150);
  actus=error?[]:data.sort((a,b)=>new Date(b.publie_le||b.vu_le)-new Date(a.publie_le||a.vu_le));
  if(feuille===$('sActu'))rendreActu();
}
function ouvrirActu(){rendreActu();ouvrirFeuille('sActu')}
$('bActu').onclick=()=>{actus=null;infos=null;numeros=null;ouvrirActu()};
$('sActu').addEventListener('click',e=>{
  const o=e.target.closest('[data-ong]');if(o){ongletActu=o.dataset.ong;rendreActu();return}
  const d=e.target.closest('[data-cdom]');if(d){filtreC.dom=d.dataset.cdom;rendreActu();return}
  const t=e.target.closest('[data-ctype]');if(t){filtreC.type=t.dataset.ctype;rendreActu();return}
  if(e.target.closest('[data-csuivis]')){filtreC.suivis=!filtreC.suivis;rendreActu();return}
  if(e.target.closest('[data-cclos]')){filtreC.clos=!filtreC.clos;rendreActu();return}
  const s=e.target.closest('[data-suivre]');
  if(s){const id=Number(s.dataset.suivre),c=concours.find(x=>x.id===id),l=suivis();
    if(l[id]){delete l[id];toast('Vous ne suivez plus ce concours.')}else{l[id]={intitule:c.intitule,date_limite:c.date_limite,date_epreuve:c.date_epreuve};toast(PONT?'Concours suivi : rappel 3 jours et 1 jour avant la date limite.':'Concours suivi.')}
    stock.set('sa_suivis',l);majSuivis();rendreActu()}
});

// ---------- Notifications ----------
const PROVS=['Estuaire','Haut-Ogooué','Moyen-Ogooué','Ngounié','Nyanga','Ogooué-Ivindo','Ogooué-Lolo','Ogooué-Maritime','Woleu-Ntem'];
function reglage(){let p={actif:true,niveau:1,provinces:[],concours:false,pannes:true,pres:false,rayon:5};try{p=Object.assign(p,PONT?JSON.parse(PONT.prefs()):stock.get('sa_reglages')||{})}catch(e){}return p}
function envoyerMesLieux(){
  stock.set('sa_lieux',MESLIEUX);if(typeof synchroniserPush==='function'&&abonnement)synchroniserPush();
  if(PONT&&PONT.mesLieux)try{PONT.mesLieux(JSON.stringify(MESLIEUX.filter(id=>LIEUX[id]).map(id=>({id,nom:nomLieu(id),lat:LIEUX[id][2],lon:LIEUX[id][1],province:LIEUXP[id]>=0?DATA[LIEUXP[id]].nom:null}))))}catch(e){}
}
// ---------- Version web installable (iPhone, navigateurs) ----------
const WEB=!PONT&&window.isSecureContext&&location.protocol!=='file:'&&'serviceWorker' in navigator;
const IOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const AUTONOME=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const PUSH_OK='PushManager' in window&&'Notification' in window;
let abonnement=null,swReg=null;
if(WEB){
  navigator.serviceWorker.register('sw.js').then(r=>{swReg=r;return r.pushManager&&r.pushManager.getSubscription()}).then(a=>{abonnement=a||null;if(abonnement)synchroniserPush()}).catch(()=>{});
  navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.focus)window.saFocus(e.data.focus)});
  const h=location.hash.match(/^#focus=([a-z0-9_\-]+)$/i);if(h){window.saFocus(h[1]);history.replaceState(null,'',location.pathname)}
}
const b64=s=>{const p='='.repeat((4-s.length%4)%4),r=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from([...r].map(c=>c.charCodeAt(0)))};
function prefsPush(){const p=reglage();return {actif:p.actif!==false,niveau:p.niveau,provinces:p.provinces||[],concours:p.concours!==false,pannes:p.pannes!==false,pres:!!p.pres,rayon:p.rayon||5,
  lieux:MESLIEUX.filter(id=>LIEUX[id]).map(id=>({nom:nomLieu(id),lat:LIEUX[id][2],lon:LIEUX[id][1],province:LIEUXP[id]>=0?DATA[LIEUXP[id]].nom:null}))}}
async function synchroniserPush(){
  if(!abonnement)return;const j=abonnement.toJSON();
  await SB.rpc('enregistrer_push',{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth,p_prefs:prefsPush()});
}
async function activerPush(){
  try{
    const perm=await Notification.requestPermission();
    if(perm!=='granted'){toast('Notifications refusées. Vous pourrez les autoriser plus tard dans les réglages du téléphone.');rendreNotifs();return}
    const reg=swReg||await navigator.serviceWorker.ready;
    const {data:cle}=await SB.rpc('cle_push_publique');if(!cle)throw new Error('clé');
    abonnement=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(cle)});
    const st=stock.get('sa_reglages')||{};if(st.niveau==null)stock.set('sa_reglages',Object.assign({actif:true,niveau:1,provinces:[],concours:false,pannes:true,pres:false,rayon:5},st));
    await synchroniserPush();toast('Notifications activées.');
  }catch(e){toast('Impossible d’activer les notifications sur cet appareil.')}
  rendreNotifs();
}
async function desactiverPush(){
  try{if(abonnement){await SB.rpc('supprimer_push',{p_endpoint:abonnement.endpoint});await abonnement.unsubscribe()}}catch(e){}
  abonnement=null;toast('Notifications désactivées.');rendreNotifs();
}
function blocWeb(ctrl){
  if(!WEB)return '<h3>Notifications</h3><p class="meta">Les notifications fonctionnent dans l’application installée : sur Android avec l’application, sur iPhone avec la version à ajouter à l’écran d’accueil.</p>';
  if(IOS&&!AUTONOME)return `<h3>Notifications</h3><p class="avert">Sur iPhone, les notifications ne marchent qu’une fois l’application installée.</p>${aideInstall()}`;
  if(!PUSH_OK)return '<h3>Notifications</h3><p class="meta">Ce navigateur ne gère pas les notifications. Sur iPhone, il faut iOS 16.4 ou plus récent.</p>';
  if(!abonnement)return `<h3>Notifications</h3><p class="meta">Recevez les alertes même quand l’application est fermée.</p><button type="button" class="prim" id="wActiver" style="width:100%">Activer les notifications</button>`;
  return `<h3>Notifications</h3>${ctrl}<button type="button" class="sec" id="wDesactiver" style="width:100%">Désactiver les notifications sur ce téléphone</button>
   <p class="meta">Les nouveautés sont vérifiées toutes les 2 minutes et arrivent même application fermée.</p>`;
}
function aideInstall(){
  return IOS?`<ol class="etapes"><li>Ouvrez cette page dans <strong>Safari</strong>.</li><li>Touchez le bouton <strong>Partager</strong> <span aria-hidden="true">(le carré avec une flèche vers le haut)</span>.</li><li>Choisissez <strong>Sur l’écran d’accueil</strong>, puis <strong>Ajouter</strong>.</li><li>Ouvrez Sentinelle Alerte depuis la nouvelle icône.</li></ol>`
   :`<p class="meta">Dans le menu du navigateur, choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».</p>`;
}
// Bandeau d'installation (une fois par semaine au plus, jamais dans l'application installée)
let invitInstall=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();invitInstall=e;montrerBandeau()});
function montrerBandeau(){
  if(!WEB||AUTONOME||Date.now()-(stock.get('sa_bandeau')||0)<7*864e5||$('bandeau'))return;
  if(!IOS&&!invitInstall)return;
  const d=document.createElement('div');d.id='bandeau';d.className='carte';d.setAttribute('role','dialog');d.setAttribute('aria-label','Installer l’application');
  d.innerHTML=`<strong>Installer Sentinelle Alerte</strong>${IOS?`<p>Touchez <strong>Partager</strong> puis <strong>Sur l’écran d’accueil</strong> : l’application s’ouvre en plein écran et reçoit les notifications.</p>`:'<p>Ajoutez l’application à l’écran d’accueil pour l’ouvrir en un geste et recevoir les notifications.</p>'}
   <div class="act">${invitInstall?'<button type="button" class="prim" id="bdInstaller">Installer</button>':''}<button type="button" class="sec" id="bdPlusTard">Plus tard</button></div>`;
  document.body.appendChild(d);
  $('bdPlusTard').onclick=()=>{stock.set('sa_bandeau',Date.now());d.remove()};
  if($('bdInstaller'))$('bdInstaller').onclick=async()=>{invitInstall.prompt();await invitInstall.userChoice.catch(()=>{});invitInstall=null;d.remove()};
}
if(WEB&&IOS&&!AUTONOME)setTimeout(montrerBandeau,4000);

function rendreNotifs(){
  const p=reglage(),ok=PONT?PONT.autorise():false;
  const lieux=`<h3>Mes lieux</h3><p class="meta">Domicile, travail, école des enfants… jusqu’à 5 lieux. Ils apparaissent en tête du résumé et servent aux notifications.</p>
   <div class="grille">${MESLIEUX.filter(id=>LIEUX[id]).map(id=>`<span class="chipL">${esc(nomLieu(id))}<button type="button" data-retirer="${id}" aria-label="Retirer ${esc(nomLieu(id))}">×</button></span>`).join('')||'<span class="meta">Aucun lieu enregistré.</span>'}</div>
   ${MESLIEUX.length<5?`<label class="champ">Ajouter un lieu<select id="mAjout">${optionsLieux('Choisir une ville ou un quartier')}</select></label><button type="button" class="sec" id="mPos" style="width:100%;margin-top:8px">Ajouter l’endroit où je suis</button><span class="meta" id="mPosTxt" role="status"></span>`:''}`;
  const ctrl=`<label class="ligneC"><input type="checkbox" id="nActif" ${p.actif?'checked':''}> Recevoir des notifications</label>
  <label class="ligneC"><input type="checkbox" id="nConc" ${p.concours!==false?'checked':''}> Nouveaux concours, recrutements et examens</label>
  <label class="ligneC"><input type="checkbox" id="nPannes" ${p.pannes!==false?'checked':''}> Pannes et trafic : près de mes lieux dès la première déclaration, ailleurs à partir de 3 personnes</label>
  <h3>Me prévenir pour</h3><p class="meta">Près de mes lieux, vous êtes prévenu de tout, quel que soit le niveau.</p><div class="seg" role="group" aria-label="Niveau">${['Urgent seulement','Urgent et important','Tout'].map((t,i)=>`<button type="button" data-nniv="${[0,1,3][i]}" aria-pressed="${p.niveau===[0,1,3][i]}">${t}</button>`).join('')}</div>
  <h3>Où</h3>
  <label class="ligneC"><input type="checkbox" id="nPres" ${p.pres&&MESLIEUX.length?'checked':''} ${MESLIEUX.length?'':'disabled'}> Seulement autour de mes lieux${MESLIEUX.length?'':' (ajoutez d’abord un lieu)'}</label>
  <div class="seg" role="group" aria-label="Distance" ${p.pres&&MESLIEUX.length?'':'hidden'} id="nRayon">${[2,5,10,25].map(r=>`<button type="button" data-rayon="${r}" aria-pressed="${(p.rayon||5)===r}">${r} km</button>`).join('')}</div>
  <div id="nProvBloc" ${p.pres&&MESLIEUX.length?'hidden':''}><p class="meta">Provinces suivies. Aucune case cochée : tout le Gabon.</p>
  <div class="grilleP">${PROVS.map(v=>`<label class="ligneC"><input type="checkbox" data-nprov="${esc(v)}" ${p.provinces.includes(v)?'checked':''}> ${esc(v)}</label>`).join('')}</div></div>
  <p class="meta">Les alertes qui concernent tout le pays arrivent toujours.</p>
`;
  const notifs=PONT?`<h3>Notifications</h3>${ok?'':'<p class="avert">Les notifications sont bloquées pour cette application.</p><button type="button" class="prim" id="nAutoriser" style="width:100%">Autoriser les notifications</button>'}
  ${ctrl}  <button type="button" class="sec" id="nEssai" style="width:100%">Recevoir une notification d’essai</button>
  <p class="meta">Le téléphone vérifie les nouveautés environ toutes les 15 minutes, même application fermée. Android peut espacer ces vérifications quand la batterie est faible.</p>
  ${PONT.iconeVivante?`<h3>Icône de l’application</h3><p class="meta">Pendant une alerte, l’icône sur votre téléphone devient rouge (alerte urgente) ou affiche un nuage (fortes pluies) près de vos lieux, puis redevient normale. Le changement se fait application fermée.${(()=>{try{const i=PONT.icone();return i==='alerte'?' Icône actuelle : alerte urgente.':i==='meteo'?' Icône actuelle : météo.':' Icône actuelle : normale.'}catch(e){return''}})()}</p>
  <label class="ligneC"><input type="checkbox" id="nIcone" ${p.icone!==false?'checked':''}> Changer l’icône pendant une alerte</label>`:''}`:blocWeb(ctrl);
  let inc='';try{inc=PONT&&PONT.incident?PONT.incident():''}catch(e){}
  const rapport=inc?`<h3>Rapport technique</h3><p class="meta">Un incident a été enregistré au démarrage. L’application fonctionne, mais ce rapport aide à corriger le problème.</p><button type="button" class="sec" id="nRapport" style="width:100%">Envoyer le rapport</button>`:'';
  $('cNotifs').innerHTML=`${rapport}${lieux}${notifs}
   <h3>Économie de données</h3>
   <label class="ligneC"><input type="checkbox" id="nEco" ${ECO?'checked':''}> Économiser les données mobiles</label>
   <p class="meta">Actualisation toutes les 5 minutes au lieu d’en continu, et photos affichées seulement quand vous les demandez.</p>
   <h3>Lecture à voix haute</h3><p class="meta">Le bouton « Écouter » lit les alertes avec la voix française du téléphone. Les langues locales (fang, punu, nzebi, myènè…) ne sont pas encore disponibles : aucune voix de synthèse n’existe pour elles.</p>
   <button type="button" class="sec ico large" id="nVoix">${ICO.son} Essayer la voix</button>
   ${peutMaj()?`<h3>Mise à jour de l’application</h3><p class="meta" id="majTexte" role="status">Version ${esc(PONT.versionNom())} installée.</p><button type="button" class="sec" id="nMaj" style="width:100%">${majInfo&&majInfo.versionCode>Number(PONT.versionCode())?`Télécharger la version ${esc(majInfo.versionName)}`:'Rechercher une mise à jour'}</button>`:''}
   <h3>Espace modération et partenaires</h3>
   <p class="meta">Pour les modérateurs, les mairies, les services et les forces de l’ordre partenaires : la console de Sentinelle, avec un compte.</p>
   <a class="sec" href="${CONSOLE_URL}" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;width:100%;min-height:44px;margin-top:8px;text-decoration:none;box-sizing:border-box;color:#17212F">Ouvrir la console</a>`;
  const sauver=()=>{if(!$('nActif'))return;const q={actif:$('nActif').checked,concours:$('nConc').checked,pannes:$('nPannes').checked,pres:$('nPres').checked,icone:$('nIcone')?$('nIcone').checked:p.icone!==false,
    rayon:Number(($('cNotifs').querySelector('[data-rayon][aria-pressed=true]')||{dataset:{rayon:5}}).dataset.rayon),
    niveau:Number(($('cNotifs').querySelector('[data-nniv][aria-pressed=true]')||{dataset:{nniv:1}}).dataset.nniv),provinces:[...$('cNotifs').querySelectorAll('[data-nprov]:checked')].map(x=>x.dataset.nprov)};if(PONT)PONT.enregistrer(JSON.stringify(q));else{stock.set('sa_reglages',q);synchroniserPush()}};
  $('cNotifs').onchange=e=>{
    if(e.target.id==='nEco'){stock.set('sa_eco',e.target.checked);toast('Réglage enregistré. Redémarrage…');setTimeout(()=>location.reload(),900);return}
    if(e.target.id==='mAjout'){const v=e.target.value;if(v&&!MESLIEUX.includes(v)){MESLIEUX.push(v);envoyerMesLieux();rendreNotifs()}return}
    sauver();if(e.target.id==='nPres')rendreNotifs();
  };
  $('cNotifs').onclick=e=>{
    const b=e.target.closest('[data-nniv],[data-rayon]');if(b){b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));sauver()}
    const r=e.target.closest('[data-retirer]');if(r){MESLIEUX=MESLIEUX.filter(x=>x!==r.dataset.retirer);envoyerMesLieux();rendreNotifs()}
    if(e.target.id==='nEssai'){PONT.essai();toast('Notification d’essai envoyée.')}
    if(e.target.id==='wActiver'){e.target.disabled=true;activerPush()}
    if(e.target.id==='wDesactiver')desactiverPush();
    if(e.target.id==='nAutoriser'){PONT.demander();setTimeout(rendreNotifs,4000)}
    if(e.target.id==='nRapport'){partager('Rapport technique Sentinelle Alerte\n\n'+inc);try{PONT.oublierIncident()}catch(x){}}
    if(e.target.closest('#nVoix'))lire('Bonjour. Voici comment Sentinelle Alerte lit les alertes à voix haute.');
    if(e.target.id==='mPos'){
      if(!navigator.geolocation){$('mPosTxt').textContent='Position indisponible.';return}
      $('mPosTxt').textContent='Recherche de votre position…';
      navigator.geolocation.getCurrentPosition(q=>{
        const la=q.coords.latitude,lo=q.coords.longitude;let best=null,dm=1e9;
        Object.entries(LIEUX).filter(([,L])=>L[3]==='ville'||L[3]==='quartier').forEach(([id,L])=>{const d=km(la,lo,L[2],L[1])*(L[3]==='quartier'?1:1.6);if(d<dm){dm=d;best=id}});
        if(!best||dm>40){$('mPosTxt').textContent='Aucun lieu connu près de vous.';return}
        if(!MESLIEUX.includes(best)){MESLIEUX.push(best);envoyerMesLieux()}rendreNotifs();toast(`${nomLieu(best)} ajouté à vos lieux.`);
      },()=>{$('mPosTxt').textContent='Position refusée ou introuvable.'},{enableHighAccuracy:true,timeout:15000});
    }
  };
}
$('bNotif').onclick=()=>{rendreNotifs();ouvrirFeuille('sNotifs')};

// ---------- Navigation ----------
let anim=null,relief=true;
const PHI3D=.62,PHI2D=.02;
function aller(cible,dist,phi,theta){
  if(MBon){
    const o={duration:reduit?0:700};
    if(cible)o.center=[cible.x/k+cx,-cible.z/k+cy];
    if(dist!=null&&dist>=distTout()*.9){MB.fitBounds(MB_GABON,{padding:mbMarges(),bearing:0,pitch:0,duration:reduit?0:700});return}
    if(dist!=null)o.zoom=dist<=12?Math.max(MB.getZoom(),14.5):MBfit+Math.log2(distTout()/dist)*1.4;
    if(theta!=null)o.bearing=theta*180/Math.PI;
    MB.easeTo(o);return;
  }
  const s=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  const t=new THREE.Spherical(Math.min(80,Math.max(controls.minDistance,dist??s.radius)),phi??s.phi,theta??s.theta);
  let d=t.theta-s.theta;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;t.theta=s.theta+d;
  anim={t0:performance.now(),dur:reduit?1:650,c0:controls.target.clone(),c1:(cible??controls.target).clone(),s0:s,s1:t};
}
const distTout=()=>Math.max(40,29/camera.aspect);
function toutVoir(){aller(new THREE.Vector3(),distTout(),relief?PHI3D:PHI2D,0)}
// La carte est-elle loin de la vue d'ensemble ? (zoom, déplacement ou rotation)
function carteLoin(){
  if(MBon){const c=MB.getCenter();return MB.getZoom()>MBfit+1||Math.abs(MB.getBearing())>10||Math.hypot(c.lng-cx,c.lat-cy)>1.5}
  const s=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  let th=s.theta%(2*Math.PI);if(th>Math.PI)th-=2*Math.PI;if(th<-Math.PI)th+=2*Math.PI;
  return s.radius<distTout()*.7||Math.hypot(controls.target.x,controls.target.z)>2.5||Math.abs(th)>.35;
}
// Bouton retour d'Android : carte éloignée, recentrer ; sinon revenir à l'accueil ; depuis l'accueil, quitter
window.saLoin=()=>!ACCUEIL;
window.saRevoir=()=>{fermerPop();if(carteLoin())toutVoir();else montrerAccueil(true)};
$('revoir').onclick=()=>{fermerPop();toutVoir()};
let loinAvant=false,loinVerif=0;
controls.addEventListener('start',()=>{anim=null});
$('zPlus').onclick=()=>MBon?MB.zoomIn():aller(null,camera.position.distanceTo(controls.target)*.65);
$('zMoins').onclick=()=>MBon?MB.zoomOut():aller(null,camera.position.distanceTo(controls.target)/.65);
$('v3d').onclick=()=>{relief=!relief;$('v3d').setAttribute('aria-pressed',relief);$('v3d').textContent=relief?'3D':'2D';$('v3d').setAttribute('aria-label',relief?'Vue en relief, toucher pour passer à plat':'Vue à plat, toucher pour passer en relief');if(MBon){MB.easeTo({pitch:relief?55:0,duration:reduit?0:600});return}aller(null,null,relief?PHI3D:PHI2D)};
$('nord').onclick=()=>MBon?MB.easeTo({bearing:0}):aller(null,null,null,0);
$('centre').onclick=()=>{choisirProvince(-1,false);toutVoir()};
function choisirProvince(i,voler=true){
  provChoisie=i;$('choix').value=i;peindre();
  if(i<0)return;
  const n=items.filter(it=>it.prov===i&&visible(it)).length;
  toast(`${DATA[i].nom} : ${n} alerte${n>1?'s':''} et signalement${n>1?'s':''}`);
  if(voler){const a=provinces[i].ancre;aller(new THREE.Vector3(a.x,0,a.z),18)}
}
$('choix').onchange=e=>choisirProvince(Number(e.target.value));
// ---------- Mise à jour depuis GitHub (APK installé hors Play Store) ----------
const MAJ_URL='https://raw.githubusercontent.com/gabriellaurent51-star/sentinelle-alerte/main/release/version.json';
let majInfo=null;
const peutMaj=()=>{try{return !!(PONT&&PONT.peutMettreAJour&&PONT.peutMettreAJour())}catch(e){return false}};
const majTexte=t=>{const e=$('majTexte');if(e)e.textContent=t};
async function chercherMaj(manuel){
  if(!peutMaj())return;
  if(manuel)majTexte('Recherche d’une nouvelle version…');
  try{
    const r=await fetch(MAJ_URL+'?t='+Date.now(),{cache:'no-store'});
    if(!r.ok)throw new Error(r.status);
    const v=await r.json();stock.set('sa_maj_vu',Date.now());
    if(!v||!v.versionCode||!v.apk||!v.sha256)throw new Error('fichier de version incomplet');
    majInfo=v;
    if(v.versionCode>Number(PONT.versionCode())){
      const b=$('nMaj');if(b)b.textContent=`Télécharger la version ${v.versionName}`;
      majTexte(`Nouvelle version ${v.versionName} disponible (vous avez la ${PONT.versionNom()}).${v.notes?' '+v.notes:''}`);
      if(!manuel)toast(`Nouvelle version ${v.versionName} disponible. Touchez pour la télécharger.`,()=>{$('bNotif').click();installerMaj()},10000);
      return true;
    }
    if(manuel)majTexte(`Vous avez la dernière version (${PONT.versionNom()}).`);
  }catch(e){if(manuel)majTexte('Impossible de vérifier pour le moment. Vérifiez votre connexion et réessayez.')}
  return false;
}
function installerMaj(){
  if(!majInfo)return chercherMaj(true);
  const ok=PONT.mettreAJour(majInfo.apk,majInfo.sha256);
  majTexte(ok?'Le téléchargement s’ouvre dans le navigateur. Quand il est terminé, touchez le fichier « Sentinelle-Alerte.apk » puis « Mettre à jour ». Vos réglages et vos lieux sont conservés.':'Impossible d’ouvrir le téléchargement.');
}
window.saMaj=(etat,val)=>{
  if(etat==='progres')majTexte(val>=0?`Téléchargement… ${val} %`:'Téléchargement…');
  else if(etat==='autoriser')majTexte('Android demande votre accord : activez « Autoriser depuis cette source » pour Sentinelle Alerte, revenez ici et touchez à nouveau « Installer ».');
  else if(etat==='installation')majTexte('Installation… Android va vous demander de confirmer la mise à jour.');
  else if(etat==='erreur')majTexte(val||'La mise à jour a échoué.');
};
$('cNotifs').addEventListener('click',e=>{
  if(e.target.id!=='nMaj')return;
  if(majInfo&&majInfo.versionCode>Number(PONT.versionCode()))installerMaj();
  else chercherMaj(true).then(n=>{if(n)$('nMaj').textContent=`Télécharger la version ${majInfo.versionName}`});
});
// Vérification automatique une fois par jour, peu après l'ouverture
setTimeout(()=>{const vu=Number(stock.get('sa_maj_vu',0))||0;if(Date.now()-vu>20*3600e3)chercherMaj(false)},12000);
let tt,toastAction=null;function toast(t,action,duree){$('toast').textContent=t;$('toast').hidden=false;toastAction=action||null;$('toast').classList.toggle('actif',!!action);clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,duree||3500)}
$('toast').addEventListener('click',()=>{if(toastAction){const f=toastAction;toastAction=null;$('toast').hidden=true;f()}});
const rayon=new THREE.Raycaster();let depart=null;
renderer.domElement.addEventListener('pointerdown',e=>depart={x:e.clientX,y:e.clientY});
renderer.domElement.addEventListener('pointerup',e=>{
  if(!depart||Math.hypot(e.clientX-depart.x,e.clientY-depart.y)>8)return;
  if(ouvert){fermerPop();return}
  rayon.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1),camera);
  const t=rayon.intersectObjects(provinces.flatMap(p=>p.meshes)).at(0);
  choisirProvince(t?t.object.userData.i:-1,false);
});
function taille(){document.documentElement.style.setProperty('--basH',$('bas').offsetHeight+'px');document.documentElement.style.setProperty('--hautH',$('haut').offsetHeight+'px');renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.setViewOffset(innerWidth,innerHeight,0,innerHeight*.03,innerWidth,innerHeight);camera.updateProjectionMatrix()}
addEventListener('resize',taille);taille();
if(window.ResizeObserver){const ro=new ResizeObserver(()=>{document.documentElement.style.setProperty('--basH',$('bas').offsetHeight+'px');document.documentElement.style.setProperty('--hautH',$('haut').offsetHeight+'px')});ro.observe($('haut'));ro.observe($('bas'))}
camera.position.setFromSpherical(new THREE.Spherical(distTout(),PHI3D,0));controls.update();

const v=new THREE.Vector3(),v2=new THREE.Vector3(),ease=x=>1-Math.pow(1-x,3);let AXES=[],NOMS=null;
// Noms des villes, quartiers et repères, affichés seulement de près (sans chevauchement)
function preparerNoms(){
  const ordre={ville:0,repere:1,quartier:2};
  NOMS=Object.entries(LIEUX).filter(([,L])=>L[3] in ordre).sort((a,b)=>ordre[a[1][3]]-ordre[b[1][3]]).map(([id,L])=>{
    const el=document.createElement('span');el.className='nomL '+L[3];el.textContent=L[0];el.style.display='none';$('nomsLieux').appendChild(el);
    const q=pr([L[1],L[2]]);return {el,p:new THREE.Vector3(q.x,.72,-q.y),prov:LIEUXP[id],w:0,lon:L[1],lat:L[2],type:L[3]};
  });
}
// Position à l'écran d'un point de la carte, quelle que soit la carte affichée
function ecran(vec,prov,lon,lat){
  if(MBon){const q=MB.project([lon,lat]);return {x:q.x,y:q.y,ok:true}}
  v.copy(vec);if(prov>=0)v.y+=provinces[prov].groupe.position.y;v.project(camera);
  return {x:(v.x+1)/2*innerWidth,y:(1-v.y)/2*innerHeight,ok:v.z<1};
}
renderer.setAnimationLoop(()=>{
  if(ACCUEIL)return; // carte cachée par l'accueil : pas de calcul
  if(!MBon){
  if(anim){
    const q=Math.min(1,(performance.now()-anim.t0)/anim.dur),e=ease(q);
    controls.target.lerpVectors(anim.c0,anim.c1,e);
    const s=new THREE.Spherical(anim.s0.radius+(anim.s1.radius-anim.s0.radius)*e,anim.s0.phi+(anim.s1.phi-anim.s0.phi)*e,anim.s0.theta+(anim.s1.theta-anim.s0.theta)*e);
    camera.position.setFromSpherical(s).add(controls.target);
    if(q===1)anim=null;
  }
  controls.update();
  const t=controls.target,cl=new THREE.Vector3(THREE.MathUtils.clamp(t.x,-11,11),.8,THREE.MathUtils.clamp(t.z,-11,11));
  if(!cl.equals(t)){camera.position.add(cl.clone().sub(t));t.copy(cl)}
  renderer.render(scene,camera);
  }
  const t=controls.target;
  // Bouton « Revoir tout le Gabon » : visible seulement quand on s'est éloigné de la vue d'ensemble
  if(performance.now()-loinVerif>250){loinVerif=performance.now();const l=!anim&&carteLoin();if(l!==loinAvant){loinAvant=l;$('revoir').classList.toggle('vu',l);$('revoir').setAttribute('aria-hidden',String(!l));$('revoir').tabIndex=l?0:-1}}
  const th=MBon?-MB.getBearing()*Math.PI/180:new THREE.Spherical().setFromVector3(camera.position.clone().sub(t)).theta;
  $('boussole').style.transform=`rotate(${th*180/Math.PI}deg)`;
  if(!MBon)provinces.forEach(p=>{
    v.copy(p.ancre);v.y+=p.groupe.position.y;v.project(camera);
    p.lab.style.display=v.z<1?'':'none';
    p.lab.style.transform=`translate(${(v.x+1)/2*innerWidth}px,${(1-v.y)/2*innerHeight+16}px) translate(-50%,-50%)`;
  });
  const dist=camera.position.distanceTo(controls.target);
  if(NOMS){
    const pris=[];const montrer=MBon?MB.getZoom()>=13:dist<2.2;
    NOMS.forEach(N=>{
      // Sur Mapbox, la carte nomme déjà les quartiers : on n'ajoute que nos repères (ronds-points, carrefours…)
      if(!montrer||(MBon&&N.type!=='repere')){N.el.style.display='none';return}
      const E=ecran(N.p,N.prov,N.lon,N.lat),x=E.x,y=E.y;
      if(!E.ok||x<-50||x>innerWidth+50||y<0||y>innerHeight){N.el.style.display='none';return}
      if(!N.w){N.el.style.display='';N.w=N.el.offsetWidth||60}
      const bx=[x-N.w/2,y-8,x+N.w/2,y+8];
      if(pris.some(b=>bx[0]<b[2]+4&&bx[2]>b[0]-4&&bx[1]<b[3]+2&&bx[3]>b[1]-2)){N.el.style.display='none';return}
      pris.push(bx);N.el.style.display='';N.el.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`;
    });
  }
  AXES.forEach(X=>{
    const A=ecran(X.a,X.pa,X.la[0],X.la[1]),Bp=ecran(X.b,X.pb,X.lb[0],X.lb[1]);
    const x1=A.x,y1=A.y,x2=Bp.x,y2=Bp.y,d=Math.hypot(x2-x1,y2-y1);
    if(!A.ok||!Bp.ok||d<18){X.g.style.display='none';return}
    X.g.style.display='';X.l.forEach(l=>{l.setAttribute('x1',x1);l.setAttribute('y1',y1);l.setAttribute('x2',x2);l.setAttribute('y2',y2)});
    // flèche du sens de circulation, au milieu du tronçon
    const ux=(x2-x1)/d,uy=(y2-y1)/d,mx=x1+(x2-x1)*.72+ux*7,my=y1+(y2-y1)*.72+uy*7;
    X.f.setAttribute('d',`M${mx},${my} L${mx-ux*14-uy*8},${my-uy*14+ux*8} L${mx-ux*14+uy*8},${my-uy*14-ux*8} Z`);
  });
  const lieux={};
  points.forEach(pt=>{
    const P0=LIEUX[pt.lieu],E=ecran(pt.ancre,pt.prov,P0[1],P0[2]);
    const L=lieux[pt.lieu]??={lieu:pt.lieu,x:E.x,y:E.y,z:E.ok?0:1,r:pt.r,n:0,niv:9,c:'',pts:[]};
    L.pts.push(pt);L.n+=pt.items.length;if(pt.items[0].niv<L.niv){L.niv=pt.items[0].niv;L.c=CATS[pt.items[0].cat].c}
    pt.x=L.x+pt.dx;pt.y=L.y+pt.dy;
  });
  const liste=Object.values(lieux).filter(L=>L.z<1).sort((a,b)=>b.n-a.n),pris=new Set(),groupes=[];
  liste.forEach(A=>{
    if(pris.has(A))return;pris.add(A);const g=[A];
    if(!(ouvert&&ouvert.lieu===A.lieu))liste.forEach(B=>{if(!pris.has(B)&&!(ouvert&&ouvert.lieu===B.lieu)&&Math.hypot(A.x-B.x,A.y-B.y)<A.r+B.r+34){pris.add(B);g.push(B)}});
    groupes.push(g);
  });
  Object.values(lieux).forEach(L=>L.pts.forEach(pt=>{pt.el.style.display='none'}));
  let ia=0;
  groupes.forEach(g=>{
    if(g.length===1){g[0].pts.forEach(pt=>{pt.el.style.display='';pt.el.style.transform=`translate(${pt.x}px,${pt.y}px)`});return}
    let el=amas[ia];
    if(!el){el=document.createElement('button');el.type='button';el.className='pt amas';el.innerHTML='<span class="r"></span><span class="d"></span>';el.onclick=()=>{
      // Au zoom le plus fort, des lieux encore serrés s'ouvrent ensemble dans une seule fiche
      if((MBon?MB.getZoom()>=16.4:camera.position.distanceTo(controls.target)<=controls.minDistance*1.2)&&el._g){const its=el._g.flatMap(L=>L.pts.flatMap(p=>p.items)).sort((a,b)=>a.niv-b.niv||a.min-b.min);ouvrir({key:'amas:'+el._g.map(L=>L.lieu).join(','),lieu:el._g[0].lieu,items:its,titre:el._g.map(L=>nomLieu(L.lieu)).join(', '),x:el._x,y:el._y,el:{classList:{toggle(){},remove(){}}}});return}
      if(MBon){MB.easeTo({center:[el._c.x/k+cx,-el._c.z/k+cy],zoom:Math.min(17,MB.getZoom()+1.6),duration:reduit?0:600});return}
      aller(el._c,camera.position.distanceTo(controls.target)*.45)};$('points').appendChild(el);amas[ia]=el}
    ia++;
    const n=g.reduce((s,L)=>s+L.n,0),niv=Math.min(...g.map(L=>L.niv)),best=g.find(L=>L.niv===niv);
    const x=g.reduce((s,L)=>s+L.x,0)/g.length,y=g.reduce((s,L)=>s+L.y,0)/g.length;
    el.className='pt amas n'+niv;el.style.setProperty('--c',best.c);el.querySelector('.d').textContent=n;
    el.setAttribute('aria-label',`${g.map(L=>LIEUX[L.lieu][0]).join(', ')} : ${n} éléments. Toucher pour zoomer.`);
    const c=new THREE.Vector3();g.forEach(L=>{const P=LIEUX[L.lieu],q=pr([P[1],P[2]]);c.x+=q.x/g.length;c.z+=-q.y/g.length});el._c=c;el._g=g;el._x=x;el._y=y;
    el.style.display='';el.style.transform=`translate(${x}px,${y}px)`;
  });
  for(let j=ia;j<amas.length;j++)amas[j].style.display='none';
  if(ouvert){
    const P=$('pop'),haut=$('haut').getBoundingClientRect().bottom+8,bas=$('bas').getBoundingClientRect().top-8;
    P.style.maxHeight=Math.max(160,bas-haut)+'px';
    const w=P.offsetWidth,h=P.offsetHeight;
    let x=Math.min(Math.max(10,ouvert.x-w/2),innerWidth-w-10);
    let y=ouvert.y-h-26;if(y<haut)y=ouvert.y+26;if(y+h>bas)y=bas-h;y=Math.max(haut,y);
    P.style.transform=`translate(${x}px,${y}px)`;
  }
});
// ---------- Carte détaillée Mapbox ----------
function basculer(on){
  const avant=MBon;MBon=!!(on&&MB&&MB._pret);
  $('mbx').hidden=!MBon;$('scene').style.visibility=MBon?'hidden':'';document.body.classList.toggle('mbx',MBon);
  if(MBon&&!avant){MB.resize();
    // Cadrage calculé une fois la carte visible (cachée, elle n'a pas de taille)
    const c=MB.cameraForBounds(MB_GABON,{padding:mbMarges()});
    if(c){MBfit=c.zoom;MB.setMinZoom(Math.max(3.5,c.zoom-.4));if(!MB._cadre){MB._cadre=true;MB.jumpTo(c)}}
    relief=MB.getPitch()>10;$('v3d').setAttribute('aria-pressed',relief);$('v3d').textContent=relief?'3D':'2D'}
}
function initMapbox(){
  if(!window.mapboxgl||MB)return;
  mapboxgl.accessToken=MB_CLE;
  try{
    MB=new mapboxgl.Map({container:'mbx',style:vue==='sat'?'mapbox://styles/mapbox/standard-satellite':'mapbox://styles/mapbox/standard',language:'fr',projection:'mercator',
      bounds:MB_GABON,fitBoundsOptions:{padding:mbMarges()},maxZoom:17,pitch:0,attributionControl:true,cooperativeGestures:false});
  }catch(e){MB=null;return}
  MB._fond=vue;
  MB.on('load',()=>{
    MB.setMaxBounds([[3,-11],[20.5,9]]);
    MB._pret=true;if(navigator.onLine!==false)basculer(true);
  });
  MB.on('click',()=>{if(ouvert)fermerPop()});
}
function chargerMapbox(){
  if(ECO||navigator.onLine===false||MB||document.getElementById('mbjs'))return;
  const css=document.createElement('link');css.rel='stylesheet';css.href=`https://api.mapbox.com/mapbox-gl-js/v${MB_V}/mapbox-gl.css`;document.head.appendChild(css);
  const js=document.createElement('script');js.id='mbjs';js.src=`https://api.mapbox.com/mapbox-gl-js/v${MB_V}/mapbox-gl.js`;
  js.onload=initMapbox;js.onerror=()=>{js.remove()};document.head.appendChild(js);
}
// Sans réseau : retour à la carte intégrée ; réseau revenu : carte détaillée
addEventListener('offline',()=>basculer(false));
addEventListener('online',()=>{if(ECO)return;if(MB&&MB._pret)basculer(true);else chargerMapbox()});
peindre();rendreFiltres();etat('Chargement…','att');chargerMapbox();charger().then(()=>{envoyerMesLieux()});chargerMesPannes();
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&feuille===$('sNotifs'))rendreNotifs()});
