import {createClient} from '@supabase/supabase-js';
// Session propre à la console : elle est servie à la même adresse que l'application publique
const SB=createClient('https://xnjvepcslrwvjpkxgnix.supabase.co','sb_publishable_xJ3c2JFDtUY8MPTcQXdiGw_Uh4czrUG',{auth:{storageKey:'sa-console-auth'}});
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const CATS={sec:['Sécurité et urgences','#D32F2F'],eau:['Eau, électricité, télécoms','#F2B705'],tra:['Transport et voirie','#EF6C00'],san:['Santé et environnement','#2E7D32'],adm:['Administration','#1565C0'],etu:['Études et emploi','#7B1FA2'],eco:['Économie et vie locale','#6D4C41'],int:['Actualité internationale','#00838F'],evt:['Événements','#AD1457'],met:['Météo','#0277BD'],aut:['Autres et contenus','#78909C']};
const NIV=['Urgent','Important','Normal','Information'];
const STATUTS={en_verification:'En vérification',precision_demandee:'Précision demandée',transmis:'Transmis au service',confirme:'Confirmé',rejete:'Rejeté',cloture:'Clôturé'};
const FIAB={non_verifie:'Presse, non vérifiée',officiel:'Officiel',partenaire_verifie:'Partenaire vérifié',confirme_moderation:'Confirmé par la modération',cloture:'Clôturé'};
const TYPES_ORG={operateur:'Opérateur (eau, électricité, télécoms)',mairie:'Mairie',prefecture:'Préfecture ou gouvernorat',ministere:'Ministère ou administration',sante:'Santé',education:'Éducation',association:'Association',autre:'Autre'};
const ROLES={en_attente:'En attente',partenaire:'Partenaire',moderateur:'Modérateur',admin:'Administrateur',refuse:'Refusé'};
const ERR={droits:'Votre compte n’a pas le droit de faire cela.',motif:'Indiquez un motif (au moins 3 caractères).',titre:'Le titre doit faire entre 5 et 140 caractères.',organisation:'Choisissez une organisation active.',limite:'Trop de publications en une heure.',soi:'Vous ne pouvez pas modifier votre propre compte.',doublon:'Une organisation porte déjà ce nom.',champs:'Vérifiez les champs.',code:'Code incorrect.',deja:'Un administrateur existe déjà.'};
const ago=t=>{const m=Math.max(0,Math.round((Date.now()-new Date(t))/60000));return m<60?`il y a ${m} min`:m<1440?`il y a ${Math.round(m/60)} h`:`il y a ${Math.round(m/1440)} j`};
const quand=t=>new Date(t).toLocaleString('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const badge=n=>`<span class="niv v${n}">${NIV[n]}</span>`;
const cat=c=>`<span class="cat" style="--c:${(CATS[c]||CATS.aut)[1]}"><span class="sw"></span>${esc((CATS[c]||CATS.aut)[0])}</span>`;
const optCats=sel=>Object.entries(CATS).map(([k,v])=>`<option value="${k}" ${k===sel?'selected':''}>${esc(v[0])}</option>`).join('');
const optNiv=sel=>NIV.map((t,i)=>`<option value="${i}" ${i===sel?'selected':''}>${t}</option>`).join('');
let moi=null,role=null,onglet=null,lieux=[],orgs=[];
let tt;function toast(t,err){$('toast').textContent=t;$('toast').className=err?'err':'';$('toast').hidden=false;clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,4000)}
async function rpc(nom,args){const {data,error}=await SB.rpc(nom,args);if(error){toast('Erreur : '+error.message,true);return null}if(data&&data.ok===false){toast(ERR[data.erreur]||('Refusé : '+data.erreur),true);return null}return data??{ok:true}}

// ---------- Connexion ----------
function ecran(id){['eConnexion','eAttente','eConsole'].forEach(e=>$(e).hidden=e!==id)}
$('mode').onclick=e=>{const b=e.target.closest('[data-mode]');if(!b)return;$('mode').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));$('inscription').hidden=b.dataset.mode!=='creer';$('bConnexion').textContent=b.dataset.mode==='creer'?'Créer mon compte':'Se connecter';$('cMsg').textContent=''};
$('fConnexion').onsubmit=async e=>{
  e.preventDefault();const creer=!$('inscription').hidden,email=$('cEmail').value.trim(),mdp=$('cMdp').value;
  $('cMsg').textContent='…';
  if(creer){
    if(mdp.length<8){$('cMsg').textContent='Mot de passe : 8 caractères au moins.';return}
    if($('cNom').value.trim().length<2){$('cMsg').textContent='Indiquez votre nom.';return}
    const {data,error}=await SB.auth.signUp({email,password:mdp});
    if(error){$('cMsg').textContent='Création impossible : '+error.message;return}
    localStorage.setItem('sa_demande',JSON.stringify({nom:$('cNom').value.trim(),org:$('cOrg').value.trim(),tel:$('cTel').value.trim()}));
    if(!data.session){$('cMsg').textContent='Compte créé. Ouvrez le lien reçu par e-mail pour le confirmer, puis connectez-vous ici. (La page ouverte par le lien peut afficher une erreur : le compte est quand même confirmé.)';return}
  }else{
    const {error}=await SB.auth.signInWithPassword({email,password:mdp});
    if(error){$('cMsg').textContent=/confirm/i.test(error.message)?'Adresse e-mail pas encore confirmée : ouvrez le lien reçu par e-mail.':'E-mail ou mot de passe incorrect.';return}
  }
  demarrer();
};
$('deconnexion').onclick=async()=>{await SB.auth.signOut();location.reload()};
$('deconnexion2').onclick=$('deconnexion').onclick;
$('bCode').onclick=async()=>{const r=await rpc('devenir_admin',{p_code:$('code').value});if(r){toast('Vous êtes administrateur.');demarrer()}};

async function demarrer(){
  const {data:{session}}=await SB.auth.getSession();
  if(!session){ecran('eConnexion');return}
  moi=session.user;
  let {data:m}=await SB.from('membres').select('role,nom,organisation_id,actif').eq('user_id',moi.id).maybeSingle();
  if(!m){
    const d=JSON.parse(localStorage.getItem('sa_demande')||'null')||{nom:moi.email.split('@')[0],org:'',tel:''};
    await rpc('demander_acces',{p_nom:d.nom,p_organisation:d.org,p_telephone:d.tel});
    ({data:m}=await SB.from('membres').select('role,nom,organisation_id,actif').eq('user_id',moi.id).maybeSingle());
  }
  role=m&&m.actif?m.role:null;
  if(!['admin','moderateur','partenaire'].includes(role)){
    ecran('eAttente');$('aEmail').textContent=moi.email;
    $('aRefus').hidden=role!=='refuse';
    const {data:existe}=await SB.rpc('admin_existe');$('premierAdmin').hidden=!!existe;
    return;
  }
  ecran('eConsole');
  $('qui').textContent=`${m.nom||moi.email}, ${ROLES[role].toLowerCase()}`;
  const [l,o]=await Promise.all([SB.from('lieux').select('id,nom,province,type,ville_id').order('nom'),SB.from('organisations').select('*').order('nom')]);
  lieux=l.data||[];orgs=o.data||[];
  if(role==='partenaire'){const org=orgs.find(x=>x.id===m.organisation_id);$('qui').textContent+=` (${org?org.nom:'sans organisation'})`}
  const tabs=role==='admin'?[['tableau','Tableau de bord'],['file','File de modération'],['alertes','Alertes'],['concours','Concours et recrutements'],['pratique','Infos pratiques'],['numeros','Numéros utiles'],['reperes','Repères routiers'],['insecurite','Insécurité'],['publier','Publier une alerte'],['partenaires','Partenaires et comptes'],['journal','Journal']]
    :role==='moderateur'?[['tableau','Tableau de bord'],['file','File de modération'],['alertes','Alertes'],['concours','Concours et recrutements'],['pratique','Infos pratiques'],['numeros','Numéros utiles'],['reperes','Repères routiers'],['insecurite','Insécurité'],['journal','Journal']]:[['publier','Publier une alerte'],['alertes','Mes alertes'],['concours','Mes concours et recrutements'],['pratique','Mes infos pratiques']];
  if(role==='partenaire'){const org=orgs.find(x=>x.id===m.organisation_id);if(org&&org.actif&&org.acces_insecurite)tabs.unshift(['insecurite','Insécurité'])}
  $('nav').innerHTML=tabs.map(([k,t])=>`<button type="button" data-tab="${k}">${t}<span class="compte" id="n_${k}"></span></button>`).join('');
  ouvrir(onglet&&tabs.some(t=>t[0]===onglet)?onglet:tabs[0][0]);
  SB.channel('console').on('postgres_changes',{event:'*',schema:'public',table:'maj'},()=>{clearTimeout(window._r);window._r=setTimeout(()=>ouvrir(onglet,true),800)}).subscribe();
}
$('nav').onclick=e=>{const b=e.target.closest('[data-tab]');if(b)ouvrir(b.dataset.tab)};
function ouvrir(k,silencieux){
  onglet=k;$('nav').querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-current',b.dataset.tab===k?'page':'false'));
  if(k==='file')vueFile(silencieux);if(k==='alertes')vueAlertes(silencieux);if(k==='publier'&&!silencieux)vuePublier();if(k==='partenaires')vuePartenaires(silencieux);if(k==='journal')vueJournal();if(k==='concours')vueConcours(silencieux);if(k==='tableau')vueTableau(silencieux);if(k==='pratique')vuePratique(silencieux);if(k==='numeros')vueNumeros(silencieux);if(k==='reperes')vueReperes(silencieux);if(k==='insecurite')vueInsecurite(silencieux);
  compteFile();
}
async function compteFile(){
  if(role==='partenaire')return;
  const {count}=await SB.from('signalements').select('id',{count:'exact',head:true}).eq('statut','en_verification').eq('visible',true);
  const e=$('n_file');if(e)e.textContent=count?` ${count}`:'';
}

// ---------- File de modération ----------
let fStatut='en_verification',fProv='';
async function vueFile(silencieux){
  if(!silencieux)$('contenu').innerHTML='<p class="meta">Chargement…</p>';
  let q=SB.from('signalements').select('id,reference,titre,description,categorie,type_probleme,niveau,lieu_id,province,photo,origine,source_nom,source_url,statut,confirmations,visible,motif_moderation,cree_le,modere_le,nb_sources,resolus,utiles,inutiles,masque_par_votes').order('niveau').order('cree_le',{ascending:false}).limit(200);
  if(fStatut==='masques')q=q.eq('visible',false);else{q=q.eq('visible',true);if(fStatut)q=q.eq('statut',fStatut)}
  if(fProv)q=q.eq('province',fProv);
  const {data,error}=await q;if(error){$('contenu').innerHTML=`<p class="err">${esc(error.message)}</p>`;return}
  const provs=[...new Set(lieux.map(l=>l.province))].sort();
  $('contenu').innerHTML=`<div class="barre"><label>Statut <select id="fStatut">${[['en_verification','En vérification'],['precision_demandee','Précision demandée'],['transmis','Transmis'],['confirme','Confirmés'],['rejete','Rejetés'],['cloture','Clôturés'],['masques','Masqués'],['','Tous']].map(([v,t])=>`<option value="${v}" ${v===fStatut?'selected':''}>${t}</option>`).join('')}</select></label>
   <label>Province <select id="fProv"><option value="">Toutes</option>${provs.map(p=>`<option ${p===fProv?'selected':''}>${esc(p)}</option>`).join('')}</select></label><span class="meta">${data.length} signalement${data.length>1?'s':''}</span></div>
   ${data.length?data.map(carteSig).join(''):'<p class="vide">Rien à traiter ici. Les nouveaux signalements apparaissent tout seuls.</p>'}`;
  $('fStatut').onchange=e=>{fStatut=e.target.value;vueFile()};$('fProv').onchange=e=>{fProv=e.target.value;vueFile()};
}
function carteSig(s){
  const lieu=(lieux.find(l=>l.id===s.lieu_id)||{}).nom;
  const photo=s.photo?SB.storage.from('photos').getPublicUrl(s.photo).data.publicUrl:null;
  return `<article class="carte" data-sig="${s.id}">
   <div class="tete">${badge(s.niveau)}${cat(s.categorie)}<span class="statut s_${s.statut}">${STATUTS[s.statut]}</span>${s.visible?'':'<span class="statut s_rejete">Masqué</span>'}<span class="meta droite">${esc(s.reference)}, ${ago(s.cree_le)}</span></div>
   <div class="corps">${photo?`<a href="${esc(photo)}" target="_blank" rel="noopener"><img src="${esc(photo)}" alt="Photo du signalement" loading="lazy"></a>`:''}
    <div><h3>${esc(s.titre)}</h3>${s.type_probleme?`<p class="meta">Type : ${esc(s.type_probleme)}</p>`:''}${s.description?`<p>${esc(s.description)}</p>`:''}
    <p class="meta">${esc(lieu||'Lieu non précisé')}${s.province?', '+esc(s.province):''}. ${s.origine==='presse'?`Article de ${esc(s.source_nom||'presse')} : <a href="${esc(s.source_url)}" target="_blank" rel="noopener">lire</a>`:'Signalement citoyen'}. ${s.confirmations} confirmation${s.confirmations>1?'s':''} « je le vois aussi »${s.resolus?`, ${s.resolus} « c’est résolu »`:''}.${s.nb_sources>1?` <strong>${s.nb_sources} articles</strong> parlent de cet incident.`:''}</p>${avisVotes('signalement',s)}
    ${s.motif_moderation?`<p class="meta">Dernier motif : ${esc(s.motif_moderation)}</p>`:''}</div></div>
   <div class="actions">
    <label>Urgence <select data-k="niveau">${optNiv(s.niveau)}</select></label>
    <label>Catégorie <select data-k="categorie">${optCats(s.categorie)}</select></label>
    <label class="large">Motif ou question (obligatoire pour rejeter ou demander une précision) <input data-k="motif" maxlength="300"></label>
    <div class="boutons"><button type="button" class="ok" data-st="confirme">Confirmer</button><button type="button" data-st="transmis">Transmettre au service</button><button type="button" data-st="precision_demandee">Demander une précision</button><button type="button" data-st="cloture">Clôturer</button><button type="button" class="ko" data-st="rejete">Rejeter</button><button type="button" class="discret" data-vis="${s.visible?'0':'1'}">${s.visible?'Masquer':'Réafficher'}</button></div>
    ${majPublique('signalement',s.id)}
   </div></article>`;
}
$('contenu').addEventListener('change',async e=>{
  const c=e.target.closest('[data-sig]');if(!c||!e.target.dataset.k||e.target.dataset.k==='motif')return;
  const args={p_id:Number(c.dataset.sig),p_statut:null,p_niveau:null,p_categorie:null,p_motif:null,p_visible:null};
  if(e.target.dataset.k==='niveau')args.p_niveau=Number(e.target.value);else args.p_categorie=e.target.value;
  if(await rpc('moderer_signalement',args))toast('Modifié.');
});
$('contenu').addEventListener('click',async e=>{
  const b=e.target.closest('[data-st],[data-vis]');const c=e.target.closest('[data-sig]');if(!b||!c)return;
  const motif=c.querySelector('[data-k=motif]').value.trim()||null;
  if(['rejete','precision_demandee'].includes(b.dataset.st)&&(!motif||motif.length<3)){toast(ERR.motif,true);c.querySelector('[data-k=motif]').focus();return}
  const args={p_id:Number(c.dataset.sig),p_statut:b.dataset.st||null,p_niveau:null,p_categorie:null,p_motif:motif,p_visible:b.dataset.vis?b.dataset.vis==='1':null};
  b.disabled=true;const r=await rpc('moderer_signalement',args);b.disabled=false;
  if(r){toast(b.dataset.st?`Signalement : ${STATUTS[b.dataset.st].toLowerCase()}.`:'Visibilité modifiée.');vueFile(true)}
});

// ---------- Alertes ----------
let aFiltre='actives';
async function vueAlertes(silencieux){
  if(!silencieux)$('contenu').innerHTML='<p class="meta">Chargement…</p>';
  let q=SB.from('alertes').select('id,titre,resume,categorie,niveau,lieu_id,province,origine,fiabilite,source_nom,source_url,publie_le,expire_le,visible,organisation_id,nb_sources,resolus,utiles,inutiles,masque_par_votes').order('publie_le',{ascending:false}).limit(200);
  const now=new Date().toISOString();
  if(aFiltre==='actives')q=q.eq('visible',true).or(`expire_le.is.null,expire_le.gt.${now}`);
  if(aFiltre==='presse')q=q.eq('origine','presse').eq('fiabilite','non_verifie').eq('visible',true).or(`expire_le.is.null,expire_le.gt.${now}`);
  if(aFiltre==='masquees')q=q.eq('visible',false);
  const {data,error}=await q;if(error){$('contenu').innerHTML=`<p class="err">${esc(error.message)}</p>`;return}
  const filtres=role==='partenaire'?[['actives','En cours'],['toutes','Toutes']]:[['actives','En cours'],['presse','Presse à vérifier'],['masquees','Masquées'],['toutes','Toutes']];
  $('contenu').innerHTML=`<div class="barre"><div class="seg">${filtres.map(([v,t])=>`<button type="button" data-af="${v}" aria-pressed="${v===aFiltre}">${t}</button>`).join('')}</div><span class="meta">${data.length} alerte${data.length>1?'s':''}</span></div>
   ${data.length?data.map(carteAlerte).join(''):'<p class="vide">Aucune alerte dans cette liste.</p>'}`;
}
function carteAlerte(a){
  const lieu=(lieux.find(l=>l.id===a.lieu_id)||{}).nom,fini=a.expire_le&&new Date(a.expire_le)<new Date();
  return `<article class="carte" data-al="${a.id}">
   <div class="tete">${badge(a.niveau)}${cat(a.categorie)}<span class="statut ${a.fiabilite==='non_verifie'?'s_en_verification':'s_confirme'}">${FIAB[a.fiabilite]}</span>${a.visible?'':'<span class="statut s_rejete">Masquée</span>'}${fini?'<span class="statut s_cloture">Terminée</span>':''}<span class="meta droite">${quand(a.publie_le)}</span></div>
   <div class="corps"><div><h3>${esc(a.titre)}</h3>${a.resume?`<p>${esc(a.resume)}</p>`:''}<p class="meta">${esc(a.source_nom||'')}${a.source_url?` : <a href="${esc(a.source_url)}" target="_blank" rel="noopener">lire l’article</a>`:''}. ${esc(lieu||'Tout le Gabon')}${a.expire_le?`. Fin d’affichage : ${quand(a.expire_le)}`:''}.${a.nb_sources>1?` <strong>${a.nb_sources} articles</strong> regroupés.`:''}${a.resolus?` ${a.resolus} habitant${a.resolus>1?'s':''} indiquent que c’est résolu.`:''}</p>${avisVotes('alerte',a)}</div></div>
   <div class="actions"><label>Urgence <select data-ak="niveau">${optNiv(a.niveau)}</select></label><label>Catégorie <select data-ak="categorie">${optCats(a.categorie)}</select></label>
    <div class="boutons">${a.origine==='presse'&&a.fiabilite==='non_verifie'&&role!=='partenaire'?'<button type="button" class="ok" data-aa="confirmer">Confirmer</button>':''}${fini?'':'<button type="button" data-aa="cloturer">Terminer maintenant</button>'}<button type="button" class="discret" data-aa="${a.visible?'masquer':'afficher'}">${a.visible?'Masquer':'Réafficher'}</button></div>${majPublique('alerte',a.id)}</div></article>`;
}
$('contenu').addEventListener('click',async e=>{
  const f=e.target.closest('[data-af]');if(f){aFiltre=f.dataset.af;vueAlertes();return}
  const b=e.target.closest('[data-aa]'),c=e.target.closest('[data-al]');if(!b||!c)return;
  b.disabled=true;const r=await rpc('moderer_alerte',{p_id:Number(c.dataset.al),p_action:b.dataset.aa,p_niveau:null,p_categorie:null});b.disabled=false;
  if(r){toast({confirmer:'Alerte confirmée.',cloturer:'Alerte terminée.',masquer:'Alerte masquée.',afficher:'Alerte réaffichée.'}[b.dataset.aa]);vueAlertes(true)}
});
$('contenu').addEventListener('change',async e=>{
  const c=e.target.closest('[data-al]');if(!c||!e.target.dataset.ak)return;
  const r=await rpc('moderer_alerte',{p_id:Number(c.dataset.al),p_action:'modifier',p_niveau:e.target.dataset.ak==='niveau'?Number(e.target.value):null,p_categorie:e.target.dataset.ak==='categorie'?e.target.value:null});
  if(r)toast('Modifié.');
});

// ---------- Publier ----------
function vuePublier(){
  const orgsActives=orgs.filter(o=>o.actif);
  $('contenu').innerHTML=`<form id="fPub" class="formulaire">
   ${role==='admin'?`<label>Au nom de <select id="pOrg" required><option value="">Choisir une organisation</option>${orgsActives.map(o=>`<option value="${o.id}">${esc(o.nom)}${o.officiel?' (officiel)':''}</option>`).join('')}</select></label>${orgsActives.length?'':'<p class="meta">Créez d’abord une organisation dans « Partenaires et comptes ».</p>'}`:''}
   <label>Titre <input id="pTitre" required minlength="5" maxlength="140" placeholder="Ex. Coupure d’électricité demain de 8 h à 14 h"></label>
   <label>Détails (facultatif, 400 caractères au plus) <textarea id="pResume" rows="3" maxlength="400" placeholder="Quartiers concernés, consignes, contact…"></textarea></label>
   <div class="deux"><label>Catégorie <select id="pCat" required><option value="">Choisir</option>${optCats()}</select></label>
   <label>Urgence <select id="pNiv">${optNiv(2)}</select></label></div>
   <div class="deux"><label>Lieu <select id="pLieu">${optLieux('')}</select></label>
   <label>Affichée pendant <select id="pDuree"><option value="6">6 heures</option><option value="24" selected>24 heures</option><option value="72">3 jours</option><option value="168">7 jours</option><option value="720">30 jours</option></select></label></div>
   <p class="meta">L’alerte apparaît aussitôt dans l’application, au nom de votre organisation. Le niveau « Urgent » est réservé à un danger immédiat pour des personnes.</p>
   <button type="submit" class="ok grand">Publier l’alerte</button></form>`;
  $('fPub').onsubmit=async e=>{
    e.preventDefault();
    if(!$('pCat').value){toast('Choisissez une catégorie.',true);return}
    if($('pNiv').value==='0'&&!confirm('Publier en « Urgent » ? Tous les abonnés seront prévenus.'))return;
    const r=await rpc('publier_alerte',{p_titre:$('pTitre').value.trim(),p_resume:$('pResume').value.trim()||null,p_categorie:$('pCat').value,p_niveau:Number($('pNiv').value),p_lieu_id:$('pLieu').value||null,p_duree_heures:Number($('pDuree').value),p_organisation:role==='admin'?Number($('pOrg').value)||null:null});
    if(r){toast('Alerte publiée.');aFiltre='actives';ouvrir('alertes')}
  };
}

// ---------- Partenaires et comptes ----------
async function vuePartenaires(silencieux){
  if(!silencieux)$('contenu').innerHTML='<p class="meta">Chargement…</p>';
  const [{data:mb},{data:o}]=await Promise.all([SB.rpc('liste_membres'),SB.from('organisations').select('*').order('nom')]);
  orgs=o||[];
  const optOrg=sel=>'<option value="">Aucune</option>'+orgs.filter(x=>x.actif).map(x=>`<option value="${x.id}" ${x.id===sel?'selected':''}>${esc(x.nom)}</option>`).join('');
  const att=(mb||[]).filter(m=>m.role==='en_attente'),autres=(mb||[]).filter(m=>m.role!=='en_attente');
  const ligneM=m=>`<tr data-m="${m.user_id}"><td><strong>${esc(m.nom||'')}</strong><br><span class="meta">${esc(m.email)}${m.telephone?', '+esc(m.telephone):''}</span>${m.organisation_demandee?`<br><span class="meta">Demande : ${esc(m.organisation_demandee)}</span>`:''}</td>
    <td><select data-mk="role" aria-label="Rôle" ${m.user_id===moi.id?'disabled':''}>${Object.entries(ROLES).map(([k,t])=>`<option value="${k}" ${k===m.role?'selected':''}>${t}</option>`).join('')}</select></td>
    <td><select data-mk="org" aria-label="Organisation" ${m.user_id===moi.id?'disabled':''}>${optOrg(m.organisation_id)}</select></td>
    <td>${m.user_id===moi.id?'<span class="meta">Vous</span>':`<label class="coche"><input type="checkbox" data-mk="actif" ${m.actif?'checked':''}> Actif</label> <button type="button" data-msave>Enregistrer</button>`}</td></tr>`;
  $('contenu').innerHTML=`<h2>Demandes d’accès${att.length?` (${att.length})`:''}</h2>
   ${att.length?`<div class="tableau"><table><thead><tr><th>Personne</th><th>Rôle</th><th>Organisation</th><th></th></tr></thead><tbody>${att.map(ligneM).join('')}</tbody></table></div>`:'<p class="vide">Aucune demande. Les partenaires créent leur compte sur cette console, puis apparaissent ici.</p>'}
   <h2>Comptes</h2><div class="tableau"><table><thead><tr><th>Personne</th><th>Rôle</th><th>Organisation</th><th></th></tr></thead><tbody>${autres.map(ligneM).join('')}</tbody></table></div>
   <h2>Organisations</h2>
   <form id="fOrg" class="formulaire ligne"><label>Nom <input id="oNom" required maxlength="120" placeholder="Ex. Mairie du 1er arrondissement"></label><label>Type <select id="oType">${Object.entries(TYPES_ORG).map(([k,t])=>`<option value="${k}">${t}</option>`).join('')}</select></label><label class="coche"><input type="checkbox" id="oOff"> Autorité officielle</label><button type="submit" class="ok">Ajouter</button></form>
   <p class="meta">« Autorité officielle » : ses alertes portent la mention « Officiel ». Sinon : « Partenaire vérifié ».</p>
   <div class="tableau"><table><thead><tr><th>Organisation</th><th>Type</th><th>Mention</th><th>Chiffres d’insécurité</th><th></th></tr></thead><tbody>${orgs.map(x=>`<tr data-o="${x.id}"><td>${esc(x.nom)}</td><td>${esc(TYPES_ORG[x.type])}</td><td>${x.officiel?'Officiel':'Partenaire vérifié'}</td><td>${x.acces_insecurite?'<strong>Accès donné</strong>':'<span class="meta">Pas d’accès</span>'} <button type="button" class="discret" data-oins="${x.acces_insecurite?0:1}">${x.acces_insecurite?'Retirer':'Donner l’accès'}</button></td><td><button type="button" data-otog="off">${x.officiel?'Retirer « officiel »':'Rendre officielle'}</button> <button type="button" class="discret" data-otog="actif">${x.actif?'Désactiver':'Réactiver'}</button></td></tr>`).join('')||'<tr><td colspan="5" class="meta">Aucune organisation.</td></tr>'}</tbody></table></div>
   <p class="meta">« Chiffres d’insécurité » : réservé au commissariat, à la gendarmerie ou à la mairie. Leurs comptes voient l’onglet Insécurité : les totaux par lieu et les faits signalés, sans jamais l’identité des personnes qui signalent.</p>`;
  $('fOrg').onsubmit=async e=>{e.preventDefault();const r=await rpc('enregistrer_organisation',{p_id:null,p_nom:$('oNom').value,p_type:$('oType').value,p_officiel:$('oOff').checked,p_actif:true});if(r){toast('Organisation ajoutée.');vuePartenaires(true)}};
}
$('contenu').addEventListener('click',async e=>{
  const s=e.target.closest('[data-msave]');
  if(s){const tr=s.closest('[data-m]');const r=await rpc('gerer_membre',{p_user:tr.dataset.m,p_role:tr.querySelector('[data-mk=role]').value,p_organisation:Number(tr.querySelector('[data-mk=org]').value)||null,p_actif:tr.querySelector('[data-mk=actif]').checked});if(r){toast('Compte mis à jour.');vuePartenaires(true)}return}
  const oi=e.target.closest('[data-oins]');
  if(oi){const tr=oi.closest('[data-o]'),x=orgs.find(y=>y.id===Number(tr.dataset.o));
    if(oi.dataset.oins==='1'&&!confirm(`Donner à « ${x.nom} » l’accès aux faits d’insécurité signalés, y compris les précisions écrites ? Réservez-le aux forces de l’ordre et aux autorités.`))return;
    const r=await rpc('acces_insecurite_organisme',{p_org:x.id,p_acces:oi.dataset.oins==='1'});if(r){toast(oi.dataset.oins==='1'?'Accès donné.':'Accès retiré.');vuePartenaires(true)}return}
  const o=e.target.closest('[data-otog]');
  if(o){const tr=o.closest('[data-o]'),x=orgs.find(y=>y.id===Number(tr.dataset.o));const r=await rpc('enregistrer_organisation',{p_id:x.id,p_nom:x.nom,p_type:x.type,p_officiel:o.dataset.otog==='off'?!x.officiel:x.officiel,p_actif:o.dataset.otog==='actif'?!x.actif:x.actif});if(r){toast('Organisation mise à jour.');vuePartenaires(true)}}
});

// ---------- Concours et recrutements ----------
const TYPES_C={concours:'Concours',recrutement:'Recrutement',examen:'Examen',bourse:'Bourse',formation:'Formation',resultats:'Résultats'};
const DOMS={securite:'Défense et sécurité (douane, police, gendarmerie, armée…)',administration:'Administration et fonction publique',sante:'Santé',education:'Éducation',ecoles:'Grandes écoles et instituts',entreprises:'Entreprises',international:'International (CEMAC, étranger)',autre:'Autre'};
const FIAB_C={a_verifier:'Presse, à vérifier',verifie:'Vérifié',officiel:'Officiel'};
let cFiltre='a_verifier';
function formConcours(c){
  c=c||{};const v=k=>esc(c[k]??''),opt=(o,sel)=>Object.entries(o).map(([k,t])=>`<option value="${k}" ${k===sel?'selected':''}>${t}</option>`).join('');
  return `<form class="formulaire" data-cform="${c.id||''}">
   <label>Intitulé <input name="intitule" required minlength="5" maxlength="200" value="${v('intitule')}"></label>
   <div class="deux"><label>Type <select name="type">${opt(TYPES_C,c.type||'concours')}</select></label><label>Domaine <select name="domaine">${opt(DOMS,c.domaine||'autre')}</select></label></div>
   <div class="deux"><label>Organisateur <input name="organisateur" maxlength="160" value="${v('organisateur')}" placeholder="Ex. Direction générale des Douanes"></label><label>Lieu des épreuves <input name="lieu" maxlength="120" value="${v('lieu')}"></label></div>
   <div class="deux"><label>Date limite d’inscription <input name="date_limite" type="date" value="${v('date_limite')}"></label><label>Date des épreuves <input name="date_epreuve" type="date" value="${v('date_epreuve')}"></label></div>
   <label>Conditions (âge, diplôme, nationalité…) <textarea name="conditions" rows="2" maxlength="500">${v('conditions')}</textarea></label>
   <label>Pièces à fournir <textarea name="pieces" rows="2" maxlength="500">${v('pieces')}</textarea></label>
   <div class="deux"><label>Frais d’inscription <input name="frais" maxlength="80" value="${v('frais')}" placeholder="Ex. Gratuit, 10 000 FCFA"></label><label>Contact <input name="contact" maxlength="120" value="${v('contact')}"></label></div>
   <label>Lieu de dépôt ou d’inscription <input name="lieu_depot" maxlength="200" value="${v('lieu_depot')}"></label>
   <label>Lien vers l’avis officiel <input name="lien" type="url" maxlength="500" value="${v('lien')}" placeholder="https://…"></label>
   <label>Autres détails <textarea name="details" rows="2" maxlength="500">${v('details')}</textarea></label>
   <button type="submit" class="ok">${c.id?'Enregistrer et marquer comme vérifié':'Publier le concours'}</button></form>`;
}
async function vueConcours(silencieux){
  if(!silencieux)$('contenu').innerHTML='<p class="meta">Chargement…</p>';
  let q=SB.from('concours').select('*').order('cree_le',{ascending:false}).limit(200);
  if(cFiltre==='a_verifier')q=q.eq('fiabilite','a_verifier').eq('visible',true);if(cFiltre==='masques')q=q.eq('visible',false);if(cFiltre==='tous')q=q.eq('visible',true);
  const {data,error}=await q;if(error){$('contenu').innerHTML=`<p class="err">${esc(error.message)}</p>`;return}
  const filtres=role==='partenaire'?[['tous','Mes concours'],['masques','Masqués']]:[['a_verifier','À vérifier'],['tous','Tous'],['masques','Masqués']];
  if(role==='partenaire'&&cFiltre==='a_verifier')cFiltre='tous';
  $('contenu').innerHTML=`<details class="carte"><summary><strong>Ajouter un concours, un recrutement, un examen ou une bourse</strong></summary>${formConcours(null)}</details>
   <div class="barre"><div class="seg">${filtres.map(([v,t])=>`<button type="button" data-cf="${v}" aria-pressed="${v===cFiltre}">${t}</button>`).join('')}</div><span class="meta">${data.length} élément${data.length>1?'s':''}</span></div>
   ${data.map(c=>`<article class="carte" data-conc="${c.id}"><div class="tete"><span class="statut">${TYPES_C[c.type]}</span><span class="meta">${esc((DOMS[c.domaine]||'').split(' (')[0])}</span><span class="statut ${c.fiabilite==='a_verifier'?'s_en_verification':'s_confirme'}">${FIAB_C[c.fiabilite]}</span>${c.visible?'':'<span class="statut s_rejete">Masqué</span>'}<span class="meta droite">${quand(c.cree_le)}</span></div>
     <h3>${esc(c.intitule)}</h3><p class="meta">${c.date_limite?'Inscriptions jusqu’au '+esc(c.date_limite)+'. ':''}${c.date_epreuve?'Épreuves le '+esc(c.date_epreuve)+'. ':''}${!c.date_limite&&!c.date_epreuve?'Dates non renseignées. ':''}${c.source_url?`Article de ${esc(c.source_nom||'presse')} : <a href="${esc(c.source_url)}" target="_blank" rel="noopener">lire</a>`:esc(c.source_nom||'')}</p>
     <details><summary>Modifier et vérifier</summary>${formConcours(c)}</details>
     <div class="boutons"><button type="button" class="discret" data-cvis="${c.visible?'masquer':'afficher'}">${c.visible?'Masquer':'Réafficher'}</button></div></article>`).join('')||'<p class="vide">Rien dans cette liste.</p>'}`;
}
$('contenu').addEventListener('submit',async e=>{
  const f=e.target.closest('[data-cform]');if(!f)return;e.preventDefault();
  const g=n=>{const x=f.elements[n].value.trim();return x||null};
  const r=await rpc('enregistrer_concours',{p_id:Number(f.dataset.cform)||null,p_intitule:g('intitule'),p_organisateur:g('organisateur'),p_type:g('type'),p_domaine:g('domaine'),p_date_limite:g('date_limite'),p_date_epreuve:g('date_epreuve'),
    p_lieu:g('lieu'),p_details:g('details'),p_conditions:g('conditions'),p_pieces:g('pieces'),p_frais:g('frais'),p_lieu_depot:g('lieu_depot'),p_contact:g('contact'),p_lien:g('lien')});
  if(r){toast(f.dataset.cform?'Concours vérifié et enregistré.':'Concours publié.');vueConcours(true)}
});

$('contenu').addEventListener('click',async e=>{
  const cf=e.target.closest('[data-cf]');if(cf){cFiltre=cf.dataset.cf;vueConcours();return}
  const cv=e.target.closest('[data-cvis]');if(cv){const r=await rpc('moderer_concours',{p_id:Number(cv.closest('[data-conc]').dataset.conc),p_action:cv.dataset.cvis,p_type:null,p_date_limite:null,p_date_epreuve:null,p_lieu:null,p_organisateur:null});if(r){toast(cv.dataset.cvis==='masquer'?'Concours masqué.':'Concours réaffiché.');vueConcours(true)}return}
});

// ---------- Avis des habitants (pouces utile / pas utile) ----------
function avisVotes(type,x){
  if(!x.utiles&&!x.inutiles&&!x.masque_par_votes)return '';
  return `<p class="votesC">Avis des habitants : <strong>${x.utiles||0}</strong> utile${(x.utiles||0)>1?'s':''}, <strong>${x.inutiles||0}</strong> pas utile${(x.inutiles||0)>1?'s':''}.
   ${x.masque_par_votes?` <span class="statut s_rejete">Masqué par les votes</span> <button type="button" class="ok" data-retablir="${type}:${x.id}">Vérifié, remettre en ligne</button>`:x.inutiles>=3&&x.inutiles>x.utiles?' <span class="statut s_en_verification">Contesté</span>':''}</p>`;
}
$('contenu').addEventListener('click',async e=>{
  const b=e.target.closest('[data-retablir]');if(!b)return;const [t,id]=b.dataset.retablir.split(':');
  if(await rpc('retablir_apres_votes',{p_type:t,p_id:Number(id)})){toast('Remis en ligne. Les votes ne pourront plus le masquer.');ouvrir(onglet,true)}
});

// ---------- Mise à jour publique (suivi d'un incident) ----------
function majPublique(type,id){return `<form class="maj" data-majt="${type}" data-maji="${id}"><label class="large">Mise à jour publique, visible dans l’application <input name="t" maxlength="300" placeholder="Ex. Équipe sur place, rétablissement prévu vers 18 h"></label><button type="submit">Publier la mise à jour</button></form>`}
$('contenu').addEventListener('submit',async e=>{
  const f=e.target.closest('[data-majt]');if(!f)return;e.preventDefault();
  const t=f.elements.t.value.trim();if(t.length<2){toast('Écrivez la mise à jour.',true);return}
  const r=await rpc('ajouter_suivi',{p_type:f.dataset.majt,p_id:Number(f.dataset.maji),p_texte:t});
  if(r){f.elements.t.value='';toast('Mise à jour publiée. Elle apparaît dans le suivi de l’incident.')}
});
const nomLieu=id=>{const l=lieux.find(x=>x.id===id);if(!l)return '';const v=l.type==='quartier'&&lieux.find(x=>x.id===l.ville_id);return v?`${l.nom}, ${v.nom}`:l.nom};
const optLieux=sel=>`<option value="">Tout le Gabon</option>`+lieux.filter(l=>l.type==='province').map(p=>`<option value="${p.id}" ${p.id===sel?'selected':''}>${esc(p.nom)} (province entière)</option>`).join('')+lieux.filter(l=>l.type==='ville').map(v=>{const q=lieux.filter(x=>x.ville_id===v.id);return q.length?`<optgroup label="${esc(v.nom)}"><option value="${v.id}" ${v.id===sel?'selected':''}>${esc(v.nom)}, toute la ville</option>${q.map(x=>`<option value="${x.id}" ${x.id===sel?'selected':''}>${esc(x.nom)}</option>`).join('')}</optgroup>`:`<option value="${v.id}" ${v.id===sel?'selected':''}>${esc(v.nom)}</option>`}).join('');

// ---------- Tableau de bord ----------
const PANNES={electricite:'Électricité',eau:'Eau',reseau_airtel:'Réseau Airtel',reseau_moov:'Réseau Moov',airtel_money:'Airtel Money',moov_money:'Moov Money',bouchon:'Bouchon',route_bloquee:'Route bloquée',accident:'Accident de la route',route_inondee:'Route inondée'};
let tJours=30;
function barres(l,couleur){
  const max=Math.max(1,...l.map(x=>x.n));
  return `<ul class="barres">${l.map(x=>`<li title="${esc(x.t)} : ${x.n}"><span class="bl">${esc(x.t)}</span><span class="bp"><span class="bb" style="width:${Math.max(2,x.n/max*100)}%;background:${x.c||couleur}"></span></span><span class="bn">${x.n}</span></li>`).join('')||'<li class="meta">Aucune donnée sur la période.</li>'}</ul>`;
}
async function vueTableau(silencieux){
  if(!silencieux)$('contenu').innerHTML='<p class="meta">Chargement…</p>';
  const {data:d,error}=await SB.rpc('stats_tableau',{p_jours:tJours});
  if(error||!d||d.erreur){$('contenu').innerHTML=`<p class="err">${esc(error?error.message:'Accès refusé')}</p>`;return}
  const ps=d.par_statut||{},traites=(ps.confirme||0)+(ps.transmis||0)+(ps.cloture||0);
  const sem=d.par_semaine||[],maxS=Math.max(1,...sem.map(x=>x.n));
  $('contenu').innerHTML=`<div class="barre"><div class="seg">${[[7,'7 jours'],[30,'30 jours'],[90,'3 mois'],[365,'1 an']].map(([v,t])=>`<button type="button" data-tj="${v}" aria-pressed="${v===tJours}">${t}</button>`).join('')}</div><button type="button" class="discret" id="tExport">Exporter en CSV</button></div>
   <div class="kpis">
    <div class="kpi"><b>${d.signalements}</b><span>signalements</span><small>dont ${d.citoyens} d’habitants</small></div>
    <div class="kpi"><b>${ps.en_verification||0}</b><span>en attente de vérification</span></div>
    <div class="kpi"><b>${traites}</b><span>traités</span><small>confirmés, transmis ou clôturés</small></div>
    <div class="kpi"><b>${d.delai_prise_en_charge_h==null?'–':d.delai_prise_en_charge_h<1?'< 1 h':Math.round(d.delai_prise_en_charge_h)+' h'}</b><span>délai médian de prise en charge</span></div>
    <div class="kpi"><b>${d.alertes}</b><span>alertes publiées</span></div>
   </div>
   <div class="deuxcol">
    <section class="carte"><h3>Signalements par catégorie</h3>${barres(Object.entries(d.par_categorie||{}).sort((a,b)=>b[1]-a[1]).map(([k,n])=>({t:(CATS[k]||CATS.aut)[0],n,c:(CATS[k]||CATS.aut)[1]})))}</section>
    <section class="carte"><h3>Signalements par province</h3>${barres((d.par_province||[]).map(x=>({t:x.province,n:x.n})),'#1D56A5')}</section>
   </div>
   <section class="carte"><h3>Signalements par semaine</h3><div class="colonnes" role="img" aria-label="Signalements par semaine : ${sem.map(x=>x.semaine+' '+x.n).join(', ')}">${sem.map(x=>`<div title="Semaine du ${esc(x.semaine)} : ${x.n}"><span class="cv">${x.n}</span><span class="cb" style="height:${Math.max(2,x.n/maxS*100)}%"></span><span class="cl">${esc(x.semaine.slice(5).split('-').reverse().join('/'))}</span></div>`).join('')||'<p class="meta">Aucune donnée.</p>'}</div></section>
   <div class="deuxcol">
    <section class="carte"><h3>Problèmes récurrents par lieu</h3><p class="meta">Même lieu et même type de problème, signalé au moins deux fois sur la période.</p><div class="tableau"><table><thead><tr><th>Lieu</th><th>Problème</th><th>Fois</th></tr></thead><tbody>${(d.lieux_recurrents||[]).map(x=>`<tr><td>${esc(x.lieu)}</td><td>${esc(x.type)}</td><td>${x.n}</td></tr>`).join('')||'<tr><td colspan="3" class="meta">Aucun problème récurrent.</td></tr>'}</tbody></table></div></section>
    <section class="carte"><h3>Pannes et trafic déclarés par les habitants</h3><div class="tableau"><table><thead><tr><th>Lieu</th><th>Service</th><th>Habitants</th></tr></thead><tbody>${(d.pannes||[]).map(x=>`<tr><td>${esc(x.lieu)}</td><td>${esc(PANNES[x.type]||x.type)}</td><td>${x.personnes}</td></tr>`).join('')||'<tr><td colspan="3" class="meta">Aucune panne déclarée.</td></tr>'}</tbody></table></div></section>
   </div>`;
  $('tExport').onclick=()=>{
    const lignes=[['rubrique','libellé','valeur'],['total','signalements',d.signalements],['total','signalements d’habitants',d.citoyens],['total','alertes',d.alertes],['total','délai médian (h)',d.delai_prise_en_charge_h??''],
      ...Object.entries(ps).map(([k,n])=>['statut',STATUTS[k]||k,n]),...Object.entries(d.par_categorie||{}).map(([k,n])=>['catégorie',(CATS[k]||[k])[0],n]),
      ...(d.par_province||[]).map(x=>['province',x.province,x.n]),...sem.map(x=>['semaine',x.semaine,x.n]),...(d.lieux_recurrents||[]).map(x=>['récurrent',x.lieu+' / '+x.type,x.n]),...(d.pannes||[]).map(x=>['panne',x.lieu+' / '+(PANNES[x.type]||x.type),x.personnes])];
    const csv='﻿'+lignes.map(l=>l.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(';')).join('\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=`sentinelle-tableau-${tJours}j.csv`;a.click();
  };
}
$('contenu').addEventListener('click',e=>{const b=e.target.closest('[data-tj]');if(b){tJours=Number(b.dataset.tj);vueTableau()}});

// ---------- Infos pratiques ----------
const INFOS_T={pharmacie_garde:'Pharmacie de garde',route:'État des routes',train:'Train (Transgabonais)',service:'Services et horaires',autre:'Autre information'};
function formInfo(x){
  x=x||{};const v=k=>esc(x[k]??''),auj=new Date().toISOString().slice(0,10),sem=new Date(Date.now()+6*864e5).toISOString().slice(0,10);
  return `<form class="formulaire" data-iform="${x.id||''}">
   <div class="deux"><label>Type <select name="type">${Object.entries(INFOS_T).map(([k,t])=>`<option value="${k}" ${k===(x.type||'pharmacie_garde')?'selected':''}>${t}</option>`).join('')}</select></label><label>Lieu <select name="lieu">${optLieux(x.lieu_id)}</select></label></div>
   <label>Titre <input name="titre" required minlength="3" maxlength="140" value="${v('titre')}" placeholder="Ex. Pharmacie du Bas de Gué-Gué, de garde cette semaine"></label>
   <label>Détails (adresse, horaires, téléphone…) <textarea name="texte" rows="3" maxlength="600">${v('texte')}</textarea></label>
   <div class="deux"><label>Valable du <input name="du" type="date" required value="${x.valide_du||auj}"></label><label>au <input name="au" type="date" required value="${x.valide_au||sem}"></label></div>
   <button type="submit" class="ok">${x.id?'Enregistrer':'Publier'}</button></form>`;
}
async function vuePratique(silencieux){
  if(!silencieux)$('contenu').innerHTML='<p class="meta">Chargement…</p>';
  const {data,error}=await SB.from('infos_pratiques').select('*').order('valide_au',{ascending:false}).limit(200);
  if(error){$('contenu').innerHTML=`<p class="err">${esc(error.message)}</p>`;return}
  const auj=new Date().toISOString().slice(0,10);
  $('contenu').innerHTML=`<p class="meta">Pharmacies de garde, état des routes, horaires du train, services : ces informations apparaissent dans l’application, rubrique « Actualités et infos », jusqu’à leur date de fin.</p>
   <details class="carte" open><summary><strong>Publier une information pratique</strong></summary>${formInfo(null)}</details>
   ${data.map(x=>`<article class="carte" data-info="${x.id}"><div class="tete"><span class="statut">${INFOS_T[x.type]}</span>${x.valide_au<auj?'<span class="statut s_cloture">Expirée</span>':''}${x.visible?'':'<span class="statut s_rejete">Masquée</span>'}<span class="meta droite">${esc(nomLieu(x.lieu_id)||'Tout le Gabon')}</span></div>
     <h3>${esc(x.titre)}</h3>${x.texte?`<p>${esc(x.texte)}</p>`:''}<p class="meta">Du ${esc(x.valide_du)} au ${esc(x.valide_au)}${x.source_nom?', '+esc(x.source_nom):''}</p>
     <details><summary>Modifier</summary>${formInfo(x)}</details><div class="boutons"><button type="button" class="discret" data-ivis="${x.visible?'0':'1'}">${x.visible?'Masquer':'Réafficher'}</button></div></article>`).join('')||'<p class="vide">Aucune information publiée.</p>'}`;
}
$('contenu').addEventListener('submit',async e=>{
  const f=e.target.closest('[data-iform]');if(!f)return;e.preventDefault();
  const g=n=>{const x=f.elements[n].value.trim();return x||null};
  const r=await rpc('enregistrer_info',{p_id:Number(f.dataset.iform)||null,p_type:g('type'),p_titre:g('titre'),p_texte:g('texte'),p_lieu_id:g('lieu'),p_du:g('du'),p_au:g('au'),p_visible:null});
  if(r){toast(f.dataset.iform?'Information enregistrée.':'Information publiée.');vuePratique(true)}
});
$('contenu').addEventListener('click',async e=>{
  const b=e.target.closest('[data-ivis]');if(!b)return;const c=b.closest('[data-info]'),f=c.querySelector('[data-iform]');
  const g=n=>{const x=f.elements[n].value.trim();return x||null};
  const r=await rpc('enregistrer_info',{p_id:Number(c.dataset.info),p_type:g('type'),p_titre:g('titre'),p_texte:g('texte'),p_lieu_id:g('lieu'),p_du:g('du'),p_au:g('au'),p_visible:b.dataset.ivis==='1'});
  if(r){toast(b.dataset.ivis==='1'?'Information réaffichée.':'Information masquée.');vuePratique(true)}
});

// ---------- Numéros utiles ----------
const NUM_T={securite:'Police et gendarmerie',urgence:'Pompiers',sante:'Santé et ambulances',violences:'Violences et abus',eau_electricite:'Eau et électricité',autre:'Autres'};
function formNumero(x){
  x=x||{};const v=k=>esc(x[k]??'');
  return `<form class="formulaire" data-nform="${x.id||''}">
   <div class="deux"><label>Nom <input name="nom" required minlength="2" maxlength="80" value="${v('nom')}" placeholder="Ex. Sapeurs-pompiers"></label><label>Numéro <input name="numero" required pattern="[0-9 +]{2,20}" maxlength="20" value="${v('numero')}"></label></div>
   <div class="deux"><label>Rubrique <select name="categorie">${Object.entries(NUM_T).map(([k,t])=>`<option value="${k}" ${k===(x.categorie||'urgence')?'selected':''}>${t}</option>`).join('')}</select></label><label>Lieu <select name="lieu">${optLieux(x.lieu_id)}</select></label></div>
   <div class="deux"><label>Précision <input name="precision" maxlength="120" value="${v('precision')}" placeholder="Ex. depuis un téléphone fixe"></label><label>Source <input name="source" maxlength="200" value="${v('source')}"></label></div>
   <div class="deux"><label>Ordre d’affichage <input name="ordre" type="number" value="${x.ordre??100}"></label><label class="case"><input type="checkbox" name="verifie" ${x.verifie?'checked':''}> Numéro vérifié (appel d’essai fait)</label></div>
   <button type="submit" class="ok">${x.id?'Enregistrer':'Ajouter le numéro'}</button></form>`;
}
async function vueNumeros(silencieux){
  if(!silencieux)$('contenu').innerHTML='<p class="meta">Chargement…</p>';
  const {data,error}=await SB.from('numeros').select('*').order('ordre');
  if(error){$('contenu').innerHTML=`<p class="err">${esc(error.message)}</p>`;return}
  const nv=data.filter(x=>!x.verifie).length;
  $('contenu').innerHTML=`${nv?`<p class="avert">${nv} numéro${nv>1?'s':''} à confirmer : les sources publiques ne concordent pas toujours. Faites un appel d’essai avant de cocher « vérifié ».</p>`:''}
   <details class="carte"><summary><strong>Ajouter un numéro</strong></summary>${formNumero(null)}</details>
   ${data.map(x=>`<article class="carte" data-num="${x.id}"><div class="tete"><span class="statut">${NUM_T[x.categorie]}</span><span class="statut ${x.verifie?'s_confirme':'s_en_verification'}">${x.verifie?'Vérifié':'À confirmer'}</span>${x.visible?'':'<span class="statut s_rejete">Masqué</span>'}</div>
     <h3>${esc(x.nom)} : ${esc(x.numero)}</h3><p class="meta">${esc([nomLieu(x.lieu_id),x.precision,x.source?'Source : '+x.source:''].filter(Boolean).join('. '))}</p>
     <details><summary>Modifier</summary>${formNumero(x)}</details><div class="boutons"><button type="button" class="discret" data-nvis="${x.visible?'0':'1'}">${x.visible?'Masquer':'Réafficher'}</button></div></article>`).join('')}`;
}
const argsNumero=(f,id,vis)=>{const g=n=>{const x=f.elements[n].value.trim();return x||null};return {p_id:id,p_nom:g('nom'),p_numero:g('numero'),p_categorie:g('categorie'),p_lieu_id:g('lieu'),p_precision:g('precision'),p_source:g('source'),p_verifie:f.elements.verifie.checked,p_visible:vis,p_ordre:Number(g('ordre'))||100}};
$('contenu').addEventListener('submit',async e=>{
  const f=e.target.closest('[data-nform]');if(!f)return;e.preventDefault();
  if(await rpc('enregistrer_numero',argsNumero(f,Number(f.dataset.nform)||null,null))){toast('Numéro enregistré.');vueNumeros(true)}
});
$('contenu').addEventListener('click',async e=>{
  const b=e.target.closest('[data-nvis]');if(!b)return;const c=b.closest('[data-num]');
  if(await rpc('enregistrer_numero',argsNumero(c.querySelector('[data-nform]'),Number(c.dataset.num),b.dataset.nvis==='1'))){toast('Visibilité modifiée.');vueNumeros(true)}
});

// ---------- Repères routiers proposés par les usagers ----------
async function vueReperes(silencieux){
  if(!silencieux)$('contenu').innerHTML='<p class="meta">Chargement…</p>';
  const [{data:pr,error},{data:rep}]=await Promise.all([SB.from('propositions_reperes').select('id,nom,ville_id,lat,lon,statut,cree_le').order('cree_le',{ascending:false}).limit(200),SB.from('lieux').select('id').eq('type','repere')]);
  if(error){$('contenu').innerHTML=`<p class="err">${esc(error.message)}</p>`;return}
  const att=pr.filter(x=>x.statut==='en_attente');
  $('contenu').innerHTML=`<p class="meta">Les usagers choisissent un axe de circulation entre deux repères (ronds-points, carrefours) ou quartiers. ${(rep||[]).length} repères sont en place. Quand un repère manque, un usager le propose depuis l’endroit où il se trouve : vérifiez la position sur la carte, corrigez le nom si besoin, puis acceptez.</p>
   ${att.map(x=>`<article class="carte" data-rep="${x.id}"><div class="tete"><span class="statut s_en_verification">À vérifier</span><span class="meta droite">${esc(nomLieu(x.ville_id)||'')} · ${quand(x.cree_le)}</span></div>
     <h3>${esc(x.nom)}</h3><p><a href="https://www.openstreetmap.org/?mlat=${x.lat}&mlon=${x.lon}#map=18/${x.lat}/${x.lon}" target="_blank" rel="noopener">Voir la position sur la carte</a> (${x.lat.toFixed(5)}, ${x.lon.toFixed(5)})</p>
     <div class="boutons"><label class="large">Nom retenu <input name="n" maxlength="80" value="${esc(x.nom)}"></label><button type="button" class="ok" data-racc="1">Accepter</button><button type="button" class="discret" data-racc="0">Refuser</button></div></article>`).join('')||'<p class="vide">Aucune proposition en attente.</p>'}
   ${pr.length>att.length?`<details class="carte"><summary><strong>Propositions déjà traitées (${pr.length-att.length})</strong></summary><ul>${pr.filter(x=>x.statut!=='en_attente').map(x=>`<li>${esc(x.nom)} : ${x.statut==='accepte'?'acceptée':'refusée'}</li>`).join('')}</ul></details>`:''}`;
}
$('contenu').addEventListener('click',async e=>{
  const b=e.target.closest('[data-racc]');if(!b)return;const c=b.closest('[data-rep]');
  const r=await rpc('traiter_repere',{p_id:Number(c.dataset.rep),p_accepter:b.dataset.racc==='1',p_nom:c.querySelector('[name=n]').value.trim()||null});
  if(r){toast(b.dataset.racc==='1'?'Repère ajouté : il apparaît dans l’application.':'Proposition refusée.');vueReperes(true)}
});

// ---------- Insécurité : des faits, jamais des personnes ----------
const INS_T={vol_arrache:'Vol à l’arraché',cambriolage:'Cambriolage',braquage:'Braquage',agression:'Agression',tentative:'Tentative de vol',vol_vehicule:'Vol de véhicule',autre:'Autre'};
const TRANCHE={matin:'Matin',apres_midi:'Après-midi',soir:'Soir',nuit:'Nuit'};
const ST_INS={recu:'Reçu',transmis:'Transmis aux forces de l’ordre',classe:'Classé',rejete:'Rejeté'};
let insJours=30,insStatut='recu';
async function vueInsecurite(silencieux){
  if(!silencieux)$('contenu').innerHTML='<p class="meta">Chargement…</p>';
  const depuis=new Date(Date.now()-insJours*864e5).toISOString().slice(0,10);
  let q=SB.from('faits_insecurite').select('id,type,lieu_id,moment,tranche,role,description,statut,cree_le').gte('moment',depuis).order('cree_le',{ascending:false}).limit(300);
  if(insStatut)q=q.eq('statut',insStatut);
  const [{data:d,error},{data:faits}]=await Promise.all([SB.rpc('stats_insecurite',{p_jours:insJours}),q]);
  if(error||!d||d.erreur){$('contenu').innerHTML=`<p class="err">${esc(error?error.message:'Accès refusé')}</p>`;return}
  const pt=d.par_type||{},tr=d.par_tranche||{},sem=d.par_semaine||[],maxS=Math.max(1,...sem.map(x=>x.n)),zones=d.zones||[];
  const sn=(tr.soir||0)+(tr.nuit||0),mod=role==='admin'||role==='moderateur';
  $('contenu').innerHTML=`<p class="meta">Faits signalés anonymement par les habitants, non vérifiés. On signale des faits, jamais des personnes : aucune identité n’est enregistrée. Dans l’application, chaque fait apparaît dès l’envoi, regroupé par lieu : seuls le type, le lieu, le jour et le moment de la journée sont publiés. Rejetez les faits faux ou abusifs : ils disparaissent de la carte.</p>
   <div class="barre"><div class="seg">${[[7,'7 jours'],[30,'30 jours'],[90,'3 mois'],[365,'1 an']].map(([v,t])=>`<button type="button" data-ij="${v}" aria-pressed="${v===insJours}">${t}</button>`).join('')}</div><button type="button" class="discret" id="iExport">Exporter les zones en CSV</button></div>
   <div class="kpis">
    <div class="kpi"><b>${d.total}</b><span>faits signalés</span></div>
    <div class="kpi"><b>${pt.braquage||0}</b><span>braquages</span></div>
    <div class="kpi"><b>${pt.agression||0}</b><span>agressions</span></div>
    <div class="kpi"><b>${d.total?Math.round(sn/d.total*100):0} %</b><span>le soir ou la nuit</span></div>
    <div class="kpi"><b>${zones.length}</b><span>lieux concernés</span></div>
   </div>
   <section class="carte"><h3>Lieux les plus signalés</h3><div class="tableau"><table><thead><tr><th>Lieu</th><th>Ville</th><th>Faits</th><th>Personnes</th><th>Braquages</th><th>Agressions</th><th>Soir ou nuit</th></tr></thead><tbody>${zones.map(z=>`<tr><td><strong>${esc(z.lieu)}</strong></td><td>${esc(z.ville||'')}</td><td>${z.n}</td><td>${z.personnes}</td><td>${z.braquages}</td><td>${z.agressions}</td><td>${z.soir_nuit}</td></tr>`).join('')||'<tr><td colspan="7" class="meta">Aucun fait signalé sur la période.</td></tr>'}</tbody></table></div></section>
   <div class="deuxcol">
    <section class="carte"><h3>Par type de fait</h3>${barres(Object.entries(pt).sort((a,b)=>b[1]-a[1]).map(([k,n])=>({t:INS_T[k]||k,n})),'#B3261E')}</section>
    <section class="carte"><h3>Par moment de la journée</h3>${barres(Object.keys(TRANCHE).map(k=>({t:TRANCHE[k],n:tr[k]||0})),'#5A6574')}</section>
   </div>
   <section class="carte"><h3>Par semaine</h3><div class="colonnes" role="img" aria-label="Faits par semaine : ${sem.map(x=>x.semaine+' '+x.n).join(', ')}">${sem.map(x=>`<div title="Semaine du ${esc(x.semaine)} : ${x.n}"><span class="cv">${x.n}</span><span class="cb" style="height:${Math.max(2,x.n/maxS*100)}%;background:#B3261E"></span><span class="cl">${esc(x.semaine.slice(5).split('-').reverse().join('/'))}</span></div>`).join('')||'<p class="meta">Aucune donnée.</p>'}</div></section>
   <h2>Faits signalés</h2>
   <div class="barre"><div class="seg">${[['recu','Reçus'],['transmis','Transmis'],['classe','Classés'],...(mod?[['rejete','Rejetés']]:[]),['','Tous']].map(([v,t])=>`<button type="button" data-ist="${v}" aria-pressed="${v===insStatut}">${t}</button>`).join('')}</div></div>
   <div class="tableau"><table><thead><tr><th>Quand</th><th>Lieu</th><th>Fait</th><th>Précisions</th><th>Suite</th></tr></thead><tbody>${(faits||[]).map(f=>`<tr data-fi="${f.id}"><td>${new Date(f.moment+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'})}, ${esc((TRANCHE[f.tranche]||'').toLowerCase())}</td><td>${esc(nomLieu(f.lieu_id)||f.lieu_id)}</td><td><strong>${esc(INS_T[f.type]||f.type)}</strong><br><span class="meta">Signalé par ${f.role==='victime'?'la victime':'un témoin'}</span></td><td>${f.description?esc(f.description)+(mod?` <button type="button" class="discret" data-ieff>Effacer</button>`:''):'<span class="meta">Aucune</span>'}</td>
     <td><span class="meta">${esc(ST_INS[f.statut]||f.statut)}</span><br>${f.statut!=='transmis'?'<button type="button" data-ifs="transmis">Transmis</button> ':''}${f.statut!=='classe'?'<button type="button" class="discret" data-ifs="classe">Classer</button> ':''}${mod&&f.statut!=='rejete'?'<button type="button" class="discret" data-ifs="rejete">Rejeter</button>':''}${f.statut!=='recu'?' <button type="button" class="discret" data-ifs="recu">Remettre en reçu</button>':''}</td></tr>`).join('')||'<tr><td colspan="5" class="meta">Aucun fait dans cette liste.</td></tr>'}</tbody></table></div>
   <p class="meta">« Rejeter » retire un fait faux ou abusif des totaux. Les précisions écrites sont effacées automatiquement au bout de 90 jours, les faits au bout d’un an.</p>`;
  $('iExport').onclick=()=>{
    const lignes=[['lieu','ville','faits','personnes','braquages','agressions','soir ou nuit'],...zones.map(z=>[z.lieu,z.ville||'',z.n,z.personnes,z.braquages,z.agressions,z.soir_nuit])];
    const csv='﻿'+lignes.map(l=>l.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(';')).join('\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=`sentinelle-insecurite-${insJours}j.csv`;a.click();
  };
}
$('contenu').addEventListener('click',async e=>{
  const j=e.target.closest('[data-ij]');if(j){insJours=Number(j.dataset.ij);vueInsecurite();return}
  const st=e.target.closest('[data-ist]');if(st){insStatut=st.dataset.ist;vueInsecurite();return}
  const f=e.target.closest('[data-ifs]');
  if(f){const r=await rpc('traiter_fait',{p_id:Number(f.closest('[data-fi]').dataset.fi),p_statut:f.dataset.ifs});if(r){toast('Suite enregistrée.');vueInsecurite(true)}return}
  const x=e.target.closest('[data-ieff]');
  if(x){if(!confirm('Effacer définitivement les précisions écrites de ce fait ?'))return;const r=await rpc('effacer_precisions',{p_id:Number(x.closest('[data-fi]').dataset.fi)});if(r){toast('Précisions effacées.');vueInsecurite(true)}}
});

// ---------- Journal ----------
const ACTIONS={concours_publie:'a publié le concours',concours_verifie:'a vérifié le concours',concours_masquer:'a masqué le concours',concours_afficher:'a réaffiché le concours',signalement:'a modéré le signalement',alerte_confirmer:'a confirmé l’alerte',alerte_masquer:'a masqué l’alerte',alerte_afficher:'a réaffiché l’alerte',alerte_cloturer:'a terminé l’alerte',alerte_modifier:'a modifié l’alerte',publication:'a publié l’alerte',suivi:'a publié une mise à jour sur',info_pratique:'a publié l’information pratique',retablir_votes:'a remis en ligne, après vérification, l’élément masqué par les votes',repere_accepte:'a ajouté le repère routier',repere_refuse:'a refusé le repère proposé',fait_insecurite:'a changé la suite du fait d’insécurité',fait_precisions_effacees:'a effacé les précisions du fait d’insécurité',acces_insecurite:'a changé l’accès aux chiffres d’insécurité de l’organisation',numero:'a modifié le numéro utile',membre:'a modifié le compte',organisation:'a modifié l’organisation',premier_admin:'est devenu le premier administrateur'};
async function vueJournal(){
  $('contenu').innerHTML='<p class="meta">Chargement…</p>';
  const [{data},mb]=await Promise.all([SB.from('journal').select('*').order('quand',{ascending:false}).limit(150),role==='admin'?SB.rpc('liste_membres'):Promise.resolve({data:[]})]);
  const noms=Object.fromEntries((mb.data||[]).map(m=>[m.user_id,m.nom||m.email]));
  $('contenu').innerHTML=`<p class="meta">Chaque action de la console est enregistrée ici et ne peut pas être effacée depuis la console.</p><div class="tableau"><table><thead><tr><th>Quand</th><th>Qui</th><th>Action</th><th>Détails</th></tr></thead><tbody>${(data||[]).map(j=>`<tr><td>${quand(j.quand)}</td><td>${esc(noms[j.acteur]||ROLES[j.role]||'')}</td><td>${esc(ACTIONS[j.action]||j.action)} n° ${esc(j.cible||'')}</td><td class="meta">${esc(resumeDetails(j.details))}</td></tr>`).join('')||'<tr><td colspan="4" class="meta">Aucune action pour le moment.</td></tr>'}</tbody></table></div>`;
}
function resumeDetails(d){if(!d)return'';const p=[];if(d.statut)p.push(STATUTS[d.statut]||d.statut);if(d.niveau!=null)p.push('urgence : '+NIV[d.niveau]);if(d.categorie)p.push((CATS[d.categorie]||[d.categorie])[0]);if(d.visible===false)p.push('masqué');if(d.motif)p.push('motif : '+d.motif);if(d.titre)p.push(d.titre);if(d.role)p.push(ROLES[d.role]||d.role);if(d.nom)p.push(d.nom);return p.join(', ')}

SB.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT')ecran('eConnexion')});
demarrer();
