/* global Tesseract */
let ocrLibrary;

async function readText(image, language = 'eng') {
  if (!['eng', 'pol'].includes(language)) throw new Error('Nieobsługiwany język.');
  if (!image || !/^image\//.test(image.type) || image.size > 18 * 1024 * 1024) {
    throw new Error('Wybierz zdjęcie o rozmiarze do 18 MB.');
  }
  if (!ocrLibrary) {
    ocrLibrary = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'vendor/ocr/tesseract.min.js';
      script.onload = resolve;
      script.onerror = () => { script.remove(); reject(new Error('Nie można uruchomić odczytu zdjęcia.')); };
      document.head.appendChild(script);
    }).catch((e) => { ocrLibrary = null; throw e; });
  }
  await ocrLibrary;
  const path = new URL('vendor/ocr/', document.baseURI).href;
  const worker = await Tesseract.createWorker(language, 1, {
    workerPath: path + 'worker.min.js', corePath: path + 'tesseract-core-lstm.wasm.js',
    langPath: path, workerBlobURL: false, errorHandler: () => {},
  });
  try { return (await worker.recognize(image)).data.text; }
  finally { await worker.terminate(); }
}
