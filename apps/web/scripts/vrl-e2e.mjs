import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'

const { chromium } = await import(process.env.VRL_PLAYWRIGHT_PATH
  ? pathToFileURL(process.env.VRL_PLAYWRIGHT_PATH).href : 'playwright')
const base = process.env.VRL_TEST_URL ?? 'http://127.0.0.1:5187'
const chromiumPath = process.env.VRL_CHROMIUM_PATH
const browser = await chromium.launch({ executablePath: chromiumPath, headless: true })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  page.setDefaultTimeout(12000)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (response) => {
    if (response.url().startsWith(base) && response.status() >= 400) {
      errors.push(response.status() + ' ' + new URL(response.url()).pathname)
    }
  })
  const original = await fetch(base + '/').then((r) => r.text())
  const main = await fetch(base + '/src/main.tsx').then((r) => r.text())
  const react = main.match(/"([^"]*\/react\.js\?[^"]+)"/)[1]
  const client = main.match(/"([^"]*\/react-dom_client\.js\?[^"]+)"/)[1]
  await page.route(base + '/', (route) => route.fulfill({
    contentType: 'text/html', body: original.replace(/\/src\/main\.tsx(?:\?[^"]*)?/, '/__vrl-fixture.js'),
  }))
  const fixture = [
    'import React from ' + JSON.stringify(react),
    'import ReactDom from ' + JSON.stringify(client),
    'import "/src/styles/index.css"',
    'import { GraphCanvas } from "/src/pages/graphlabs/GraphCanvas.tsx"',
    'const start = { nodes: [',
    '  { id: "generator", type: "generate", label: "IMAGE GEN", position: {x: 25, y: 120}, data: {kind: "image", model: "", options: {}, outputs: [{id: "source", kind: "image"}]} },',
    '  { id: "out", type: "output", label: "SORTIES", position: {x: 430, y: 120}, data: {} },',
    '], edges: [{id:"wire",source:"generator",sourceHandle:"image",target:"out",targetHandle:"media"}], nodeCounters: {}, viewport: {x:0,y:0,zoom:1} }',
    'function Fixture() {',
    '  const [graph, setGraph] = React.useState(start)',
    '  const [media, setMedia] = React.useState([{ id: "source", kind: "image", originalFilename: "Original.png" }])',
    '  return React.createElement("main", {style:{height:"100dvh"}}, React.createElement(GraphCanvas, {graph,catalog:[],account:"test",media,onChange:setGraph,onRun(){},onUploadMedia:async (file)=>{',
    '    const item={id:"version",kind:"image",originalFilename:file.name};window.vrlPng=file;setMedia(list=>[...list,item]);return item',
    '  }}))',
    '}',
    'ReactDom.createRoot(document.getElementById("root")).render(React.createElement(Fixture))',
  ].join('\n')
  await page.route(/\/__vrl-fixture\.js(?:\?.*)?$/, (route) => route.fulfill({ contentType: 'text/javascript', body: fixture }))
  await page.route('**/api/v1/media/**', (route) => route.fulfill({
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#777"/><circle cx="160" cy="90" r="52" fill="#b28b76"/></svg>',
  }))
  await page.goto(base + '/')
  const node = page.locator('[data-node-id="out"]')
  await node.getByRole('button', { name: 'Ouvrir Original.png' }).click()
  await page.getByRole('dialog').getByRole('heading', { name: 'Original.png' }).waitFor()
  await page.getByRole('button', { name: 'Fermer', exact: true }).click()
  assert.equal(page.context().pages().length, 1)
  assert.equal(Math.round((await node.boundingBox()).width), 288)
  await node.getByRole('button', { name: 'Agrandir' }).click()
  assert.equal(Math.round((await node.boundingBox()).width), 560)
  const handle = await node.getByRole('button', { name: 'Redimensionner le nœud Sorties' }).boundingBox()
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2)
  await page.mouse.down()
  await page.mouse.move(handle.x + 82, handle.y + handle.height / 2, { steps: 4 })
  await page.mouse.up()
  assert((await node.boundingBox()).width > 600)

  await node.getByRole('button', { name: 'Écrire en VRL' }).click()
  const modal = page.getByRole('dialog')
  await modal.getByRole('button', { name: 'Éclaircir', exact: true }).click()
  const surface = modal.locator('[aria-label="Surface de sélection de l’image"]')
  const box = await surface.boundingBox()
  await page.mouse.move(box.x + box.width * .15, box.y + box.height * .17)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * .6, box.y + box.height * .61, { steps: 6 })
  await page.mouse.up()
  await modal.getByLabel('Note de retouche').fill('Relever la lumière du sujet')
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('epitaph:vrl:1.0:test:source')))
  const before = await saved()
  assert.equal(before.annotations[0].op, 'dodge')
  assert.equal(before.annotations[0].note, 'Relever la lumière du sujet')
  await modal.getByLabel('Zoom').focus()
  await page.keyboard.press('ArrowRight')
  assert.deepEqual((await saved()).annotations[0].region, before.annotations[0].region)
  await modal.getByRole('button', { name: 'Fermer', exact: true }).click()
  assert.equal(await node.getByRole('checkbox', { name: 'Annotations VRL' }).isChecked(), true)
  assert.equal(await node.getByText('0.5 EV').count(), 1)
  await node.getByRole('button', { name: 'Écrire en VRL' }).click()
  await modal.getByRole('button', { name: 'Retouche IA' }).click()
  await modal.getByRole('region', { name: 'Comparaison avant après' }).waitFor()
  await modal.getByRole('button', { name: 'Rejeter' }).click()
  assert.equal(await page.evaluate(() => !!window.vrlPng), false)
  await modal.getByRole('button', { name: 'Retouche IA' }).click()
  await modal.getByRole('button', { name: 'Accepter comme nouvelle version' }).click()
  await modal.getByRole('button', { name: 'Version ajoutée aux sorties' }).waitFor()
  assert.equal(await page.evaluate(() => window.vrlPng.type), 'image/png')
  await modal.getByRole('button', { name: 'Fermer', exact: true }).click()
  await node.getByRole('button', { name: 'Comparer' }).click()
  assert.equal(await modal.getByLabel('Image de gauche').inputValue(), 'source')
  assert.equal(await modal.getByLabel('Image de droite').inputValue(), 'version')
  await modal.getByRole('button', { name: 'Écrire sur cette image' }).nth(1).click()
  await modal.getByRole('heading', { name: 'Écrire en VRL' }).waitFor()
  await modal.getByText('Aucune instruction.').waitFor()
  assert.equal(page.context().pages().length, 1)
  assert.deepEqual(errors, [])
  console.log('VRL E2E passed: modal, resize, annotation, zoom, render, rejection, new version and comparison.')
} catch (error) {
  if (errors.length) console.error(errors.join('\n'))
  throw error
} finally {
  await browser.close()
}
