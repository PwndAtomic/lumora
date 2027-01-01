import assert from 'node:assert/strict'
import {dimensions,needsOCR,ocrLanguages} from '../ai-ocr.mjs'
assert.equal(Object.keys(ocrLanguages).length,10)
assert.equal(needsOCR(''),true)
assert.equal(needsOCR('Page 1'),true)
assert.equal(needsOCR('This is a normal digital PDF page containing usable text.'),false)
assert.equal(needsOCR('A digital page with corrupt text '+ '\uFFFD'.repeat(10)),true)
for(const [w,h] of [[9000,9000],[12000,1000],[600,900],[1,1]]){
 const [x,y]=dimensions(w,h,2.7)
 assert.ok(x>=1&&y>=1&&x<=3200&&y<=3200&&x*y<=8000000)
}
assert.throws(()=>dimensions(0,100))
console.log('OCR language, scan detection and image size checks passed')
