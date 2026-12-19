const {test} = require('node:test')
const assert = require('node:assert/strict')
const {mkdtemp, rm, readFile} = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const {createRequire} = require('node:module')
const sharp = createRequire(require.resolve('../skills/santa-hat/package.json'))('sharp')
const {compose, parse} = require('../skills/santa-hat/scripts/compose.cjs')

test('reject malformed and out-of-range transforms', () => {
  for (const spec of ['1,2,3','0,0,0','0,0,NaN','0,0,1,40,2','0,,1']) {
    assert.throws(() => parse(spec))
  }
})

test('two edge hats, preserved alpha, no overwrite, upright EXIF', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(),'santa-test-'))
  t.after(() => rm(dir,{recursive:true,force:true}))
  const input = path.join(dir,'original.png')
  const output = path.join(dir,'result.png')
  await sharp({create:{width:400,height:200,channels:4,background:'#00000000'}}).png().toFile(input)
  const before = await readFile(input)
  const args = [input,output,'.08,.09,.22,-35,1','.91,.09,.22,35,0']
  await compose(...args)
  const data = await sharp(output).raw().toBuffer()
  const alpha = (x,y) => data[4*(y*400+x)+3]
  assert.ok(alpha(32,18)>230 && alpha(364,18)>230)
  assert.equal(alpha(200,150),0)
  await assert.rejects(compose(...args), {code:'EEXIST'})
  assert.deepEqual(await readFile(input),before)
  const rotated = path.join(dir,'turn.jpg'), dest = path.join(dir,'upright.png')
  await sharp(input).jpeg().withMetadata({orientation:6}).toFile(rotated)
  await compose(rotated,dest,'.5,.25,.3')
  const {width,height} = await sharp(dest).metadata()
  assert.deepEqual([width,height],[200,400])
})
