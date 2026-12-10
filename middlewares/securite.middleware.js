// En-têtes compatibles avec Bootstrap et les styles dynamiques EJS.
export function securiteHTTP(req,res,next){
 res.set({
  'X-Content-Type-Options':'nosniff',
  'X-Frame-Options':'DENY',
  'Referrer-Policy':'no-referrer',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
 });
 next();
}
// Limitation locale par adresse IP, sans faire confiance à X-Forwarded-For.
// Adaptée à la démonstration mono-processus, pas à une ferme de serveurs.
function limite(max, duree){
 const compteurs=new Map();
 return (req,res,next)=>{
  const maintenant=Date.now();
  for(const [cle,etat] of compteurs)if(etat.fin<=maintenant)compteurs.delete(cle);
  const cle=req.ip || req.socket.remoteAddress || 'inconnue';
  let etat=compteurs.get(cle);
  if(!etat){
   if(compteurs.size>=10000)return res.status(503).send('Service temporairement indisponible.');
   etat={nombre:0,fin:maintenant+duree};compteurs.set(cle,etat);
  }
  if(etat.nombre>=max){res.set('Retry-After',String(Math.max(1,Math.ceil((etat.fin-maintenant)/1000))));return res.status(429).send('Trop de tentatives. Réessayez ultérieurement.');}
  etat.nombre++;next();
 };
}
export const limiterConnexion=limite(30,15*60*1000);
export const limiterInscription=limite(15,15*60*1000);
