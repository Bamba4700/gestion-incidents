// Tests HTTP non destructifs : seules les connexions/sessions sont modifiées.
// Node 24 ; ne jamais mettre les mots de passe dans le dépôt.
const base='http://localhost:3000';
const comptes=[['ADMINISTRATEUR','admin@entreprise.test','ADMIN_PASSWORD'],['TECHNICIEN','technicien@entreprise.test','TECH_PASSWORD'],['SUPERVISEUR','superviseur@entreprise.test','SUP_PASSWORD'],['UTILISATEUR','gueye@entreprise.test','USER_PASSWORD']];
let ok=0,ko=0;
function check(n,v){console.log(`${v?'OK':'ECHEC'} - ${n}`);v?ok++:ko++;}
function navigateur(){let cookie='';return async(p,options={})=>{const headers=new Headers(options.headers);if(cookie)headers.set('Cookie',cookie);const r=await fetch(base+p,{...options,headers,redirect:'manual',signal:AbortSignal.timeout(10000)});for(const c of r.headers.getSetCookie()){if(c.startsWith('gestion_incidents.sid='))cookie=c.split(';')[0];}return {status:r.status,location:r.headers.get('location'),headers:r.headers,html:await r.text()};};}
function csrf(html){const m=html.match(/name=["']_csrf["'][^>]*value=["']([a-f0-9]+)["']/i);if(!m)throw new Error('Jeton CSRF introuvable');return m[1];}
const post=(data)=>({method:'POST',body:new URLSearchParams(data)});
const redir=r=>[302,303].includes(r.status);
async function main(){
 if(comptes.some(c=>!process.env[c[2]]))throw new Error('Renseignez les quatre variables de mot de passe.');
 const visiteur=navigateur();const accueil=await visiteur('/');check('Accueil visiteur vers connexion',redir(accueil)&&accueil.location==='/connexion');
 const prive=await visiteur('/dashboard');check('Tableau de bord anonyme interdit',redir(prive)&&prive.location==='/connexion');
 const login=await visiteur('/connexion');check('En-tetes de securite',login.headers.get('x-frame-options')==='DENY'&&login.headers.get('x-content-type-options')==='nosniff'&&!!login.headers.get('content-security-policy'));
 check('POST connexion sans CSRF refuse',(await visiteur('/connexion',post({email:comptes[0][1],motDePasse:'incorrect'}))).status===403);
 const navigateurs=[];
 for(const [role,email,variable] of comptes){
  const nav=navigateur();const page=await nav('/connexion');const r=await nav('/connexion',post({_csrf:csrf(page.html),email,motDePasse:process.env[variable]}));
  const connecte=redir(r)&&r.location==='/dashboard';check(`${role} : connexion`,connecte);if(!connecte)continue;
  navigateurs.push({nav,role,email});
  const profil=await nav('/profil');check(`${role} : identite`,profil.status===200&&profil.html.includes(email));
  const dash=await nav('/dashboard');check(`${role} : tableau de bord prive`,dash.status===200&&/no-store/.test(dash.headers.get('cache-control')||''));
  const admin=await nav('/admin/utilisateurs');check(`${role} : autorisation administration`,admin.status===(role==='ADMINISTRATEUR'?200:403));
  check(`${role} : tickets`,(await nav('/tickets')).status===200);
  check(`${role} : archives`,(await nav('/tickets?espace=archives')).status===200);
  check(`${role} : notifications`,(await nav('/notifications')).status===200);
  check(`${role} : POST sans CSRF refuse`,(await nav('/notifications/tout-lire',post({}))).status===403);
 }
 for(const {nav,role,email} of navigateurs){const profil=await nav('/profil');check(`${role} : session independante`,profil.status===200&&profil.html.includes(email));const sortie=await nav('/deconnexion',post({_csrf:csrf(profil.html)}));check(`${role} : deconnexion`,redir(sortie)&&sortie.location==='/connexion');const apres=await nav('/dashboard');check(`${role} : session invalidee`,redir(apres)&&apres.location==='/connexion');}
 console.log(`\nBilan : ${ok} réussis, ${ko} échecs.`);if(ko)process.exitCode=1;
}
main().catch(e=>{console.error('Test interrompu :',e.message);process.exitCode=1;});
