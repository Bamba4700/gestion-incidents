import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { mkdir,writeFile,unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const dossierUploads=fileURLToPath(new URL('../uploads/',import.meta.url));
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:5*1024*1024,files:3,fields:10,fieldSize:25000,parts:14}}).array('pieces',3);
export const recevoirPieces=(req,res,next)=>upload(req,res,e=>{if(e){return res.status(400).send('Téléversement refusé : 3 fichiers maximum, 5 Mo chacun.');}next();});
function typeFichier(b){
 if(b.length>=8 && b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return ['image/png','.png'];
 if(b.length>=3 && b[0]===255&&b[1]===216&&b[2]===255)return ['image/jpeg','.jpg'];
 if(b.length>=5 && b.subarray(0,5).toString()==='%PDF-')return ['application/pdf','.pdf'];
 return null;
}
export async function supprimerPieces(fichiers){await Promise.allSettled(fichiers.map(f=>unlink(path.join(dossierUploads,f.nomStockage))));}
export async function stockerPieces(files=[]){
 const prepares=files.map(f=>{const type=typeFichier(f.buffer);if(!type)throw Object.assign(new Error('Seuls les fichiers PNG, JPEG et PDF sont acceptés.'),{metier:true});return {nomOriginal:path.basename(f.originalname.replace(/\\/g,'/')).replace(/[\x00-\x1f\x7f]/g,'_').slice(0,200)||'document',nomStockage:randomUUID()+type[1],mime:type[0],taille:f.size,buffer:f.buffer};});
 await mkdir(dossierUploads,{recursive:true,mode:0o700});const crees=[];
 try{for(const f of prepares){await writeFile(path.join(dossierUploads,f.nomStockage),f.buffer,{flag:'wx',mode:0o600});crees.push(f);}return crees;}catch(e){await supprimerPieces(crees);throw e;}
}
