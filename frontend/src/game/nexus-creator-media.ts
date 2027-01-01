const DB_NAME='astrix-nexus-creator-media';
const DB_VERSION=1;
const STORE_NAME='photos';
let databasePromise:Promise<IDBDatabase>|null=null;
function openDatabase():Promise<IDBDatabase>{
  if(!('indexedDB' in window))return Promise.reject(new Error('This browser does not support local photo storage.'));
  if(databasePromise)return databasePromise;
  const pending=new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open(DB_NAME,DB_VERSION);
    request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE_NAME))db.createObjectStore(STORE_NAME);};
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error??new Error('Could not open photo storage.'));
    request.onblocked=()=>reject(new Error('Photo storage is busy in another tab. Close the other ASTRIX tab and retry.'));
  }).catch(error=>{databasePromise=null;throw error;});
  databasePromise=pending;
  return pending;
}
export async function saveNexusCreatorMediaBlob(photoId:string,blob:Blob):Promise<void>{
  if(!/^[a-z0-9][a-z0-9_-]{2,63}$/i.test(photoId)||!(blob instanceof Blob)||blob.size<1||blob.size>12*1024*1024)throw new TypeError('Invalid Creator Studio image.');
  const db=await openDatabase();
  await new Promise<void>((resolve,reject)=>{
    const transaction=db.transaction(STORE_NAME,'readwrite');
    transaction.objectStore(STORE_NAME).put(blob,photoId);
    transaction.oncomplete=()=>resolve();
    transaction.onerror=()=>reject(transaction.error??new Error('Could not save the photo.'));
    transaction.onabort=()=>reject(transaction.error??new Error('Photo storage transaction was cancelled.'));
  });
}
export async function getNexusCreatorMediaBlob(photoId:string):Promise<Blob|null>{
  if(!/^[a-z0-9][a-z0-9_-]{2,63}$/i.test(photoId))return null;
  const db=await openDatabase();
  return new Promise((resolve,reject)=>{
    const request=db.transaction(STORE_NAME,'readonly').objectStore(STORE_NAME).get(photoId);
    request.onsuccess=()=>resolve(request.result instanceof Blob?request.result:null);
    request.onerror=()=>reject(request.error??new Error('Could not load the photo.'));
  });
}
export async function deleteNexusCreatorMediaBlob(photoId:string):Promise<void>{
  if(!/^[a-z0-9][a-z0-9_-]{2,63}$/i.test(photoId))return;
  const db=await openDatabase();
  await new Promise<void>((resolve,reject)=>{
    const transaction=db.transaction(STORE_NAME,'readwrite');
    transaction.objectStore(STORE_NAME).delete(photoId);
    transaction.oncomplete=()=>resolve();
    transaction.onerror=()=>reject(transaction.error??new Error('Could not delete the photo.'));
    transaction.onabort=()=>reject(transaction.error??new Error('Photo deletion was cancelled.'));
  });
}
