// One short-lived worker per exported revision. A dedicated worker does not
// wait for the page's idle-encoding queue, even during rapid repeated exports.
self.onmessage = async ({data:bitmap}) => {
  try {
    const frame = new OffscreenCanvas(bitmap.width,bitmap.height);
    frame.getContext("bitmaprenderer").transferFromImageBitmap(bitmap);
    self.postMessage(await frame.convertToBlob({type:"image/png"}));
  } catch { self.postMessage(null); }
  finally { bitmap.close(); }
};
