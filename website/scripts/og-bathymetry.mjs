// Browser capture companion to og-bathymetry.py; receives its temporary data directory.
import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const [directory, output] = process.argv.slice(2);
if (!directory || !output) throw new Error("Run og-bathymetry.py instead");
const dist = path.dirname(fileURLToPath(import.meta.resolve("maplibre-gl")));
const view = JSON.parse(
  await readFile(path.join(directory, "view.json"), "utf8"),
);
const html = `<!doctype html><style>html,body,#map{margin:0;width:100%;height:100%;background:#071421}</style><div id="map"></div>
<script type="module">
import * as maplibre from '/maplibre-gl.mjs';
const style={version:8,sources:{
 dem:{type:'raster-dem',url:'https://tiles.openwaters.io/seascape/raster.json',tileSize:512,encoding:'terrarium'},
 contours:{type:'geojson',data:'/contours.json',tolerance:0.08}
},layers:[
 {id:'ocean',type:'background',paint:{'background-color':'#071421'}},
 {id:'relief',type:'hillshade',source:'dem',paint:{'hillshade-method':'igor','hillshade-exaggeration':0.15,'hillshade-shadow-color':'#030e19','hillshade-highlight-color':'#1d3c50','hillshade-accent-color':'#102638'}},
 {id:'contours',type:'line',source:'contours',filter:['<',['get','depth'],-100],layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':'#4d9fbe','line-width':['case',['==',['%',['abs',['get','depth']],100],0],0.6,0.32],'line-opacity':['case',['==',['%',['abs',['get','depth']],100],0],0.72,0.5]}}
]};
window.errors=[];
window.map=new maplibre.Map({container:'map',style,...${JSON.stringify(view)},interactive:false,attributionControl:false,canvasContextAttributes:{preserveDrawingBuffer:true},fadeDuration:0});
map.on('error',e=>errors.push(e.error.message));
map.once('idle',()=>window.ready=true);
</script>`;
const modules = new Set([
  "maplibre-gl.mjs",
  "maplibre-gl-shared.mjs",
  "maplibre-gl-worker.mjs",
]);
const server = createServer(async (req, res) => {
  try {
    const name = new URL(req.url, "http://localhost").pathname.slice(1);
    if (!name)
      return res.writeHead(200, { "Content-Type": "text/html" }).end(html);
    if (name === "contours.json") {
      return res
        .writeHead(200, { "Content-Type": "application/json" })
        .end(await readFile(path.join(directory, name)));
    }
    if (modules.has(name)) {
      return res
        .writeHead(200, { "Content-Type": "text/javascript" })
        .end(await readFile(path.join(dist, name)));
    }
    res.writeHead(404).end();
  } catch (error) {
    console.error(error);
    res.writeHead(500).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  try {
    browser = await chromium.launch({ channel: "chrome" });
  } catch {
    browser = await chromium.launch();
  }
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => window.ready === true, null, {
    timeout: 90000,
  });
  const state = await page.evaluate(() => ({
    errors,
    count: map.queryRenderedFeatures({ layers: ["contours"] }).length,
  }));
  if (state.errors.length || !state.count)
    throw new Error(JSON.stringify(state));
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        map.once("render", () => resolve());
        map.triggerRepaint();
      }),
  );
  const png = await page.screenshot();
  if (png.readUInt32BE(16) !== 1200 || png.readUInt32BE(20) !== 630)
    throw new Error("Wrong PNG dimensions");
  await writeFile(output, png);
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
