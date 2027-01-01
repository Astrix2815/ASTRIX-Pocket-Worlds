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
  if(!/^[a-z0-9][a-z0-9_-]{2,63}$/i.test(photoId)||!(blob instanceof Blob)||blob.size<1||blob.size>12*1024*1024)throw new TypeError('Invalid Creator Studio media.');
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


/** Record a short, silent clip from the live Phaser canvas; media stays on this device. */
export const NEXUS_CREATOR_CLIP_DURATION_MS = 8_000;
export async function recordNexusCreatorCanvasClip(
  durationMs = NEXUS_CREATOR_CLIP_DURATION_MS
): Promise<Blob> {
  if (!Number.isInteger(durationMs) || durationMs < 5_000 || durationMs > 15_000) {
    throw new RangeError('Creator clips must be between five and fifteen seconds.');
  }
  const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas canvas');
  if (!canvas || canvas.width < 1 || canvas.height < 1) {
    throw new Error('The game canvas is not ready. Return to the world and try again.');
  }
  if (typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
    throw new Error('This browser does not support local canvas video recording.');
  }
  const stream = canvas.captureStream(24);
  const mimeType = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm'
  ].find((candidate) => MediaRecorder.isTypeSupported(candidate));
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: 1_000_000
    });
  } catch (error) {
    stream.getTracks().forEach((track) => track.stop());
    throw new Error(error instanceof Error ? error.message : 'Could not start video recording.');
  }
  return await new Promise<Blob>((resolve, reject) => {
    const chunks: BlobPart[] = [];
    let totalBytes = 0;
    let settled = false;
    const finish = (error?: Error, blob?: Blob): void => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      stream.getTracks().forEach((track) => track.stop());
      if (error) reject(error);
      else if (blob) resolve(blob);
      else reject(new Error('The video recording did not produce a file.'));
    };
    const timer = window.setTimeout(() => {
      if (recorder.state !== 'inactive') recorder.stop();
    }, durationMs);
    recorder.ondataavailable = (event: BlobEvent) => {
      if (!event.data.size) return;
      totalBytes += event.data.size;
      if (totalBytes > 12 * 1024 * 1024) {
        if (recorder.state !== 'inactive') recorder.stop();
        finish(new Error('This clip is too large to store on this device. Try a shorter recording.'));
        return;
      }
      chunks.push(event.data);
    };
    recorder.onerror = () => finish(new Error('The browser could not finish the video recording.'));
    recorder.onstop = () => {
      if (settled) return;
      const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
      if (blob.size < 1024) {
        finish(new Error('The clip is empty. Return to the world and try recording again.'));
        return;
      }
      finish(undefined, blob);
    };
    try {
      recorder.start(250);
    } catch (error) {
      finish(error instanceof Error ? error : new Error('Could not start video recording.'));
    }
  });
}
