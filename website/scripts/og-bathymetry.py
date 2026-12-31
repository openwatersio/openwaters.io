#!/usr/bin/env python3
"""Render a share-card background from real Seascape elevations.

Requires Python with GDAL and NumPy, gdal_contour, ogr2ogr, curl, Node,
installed website dependencies, and Chrome (or Playwright Chromium).
Example: python3 scripts/og-bathymetry.py --lon -135.89719 --lat 53.35915 --zoom 9.8 --output /tmp/bowie.png
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import math
from pathlib import Path
import subprocess
import tempfile

import numpy as np
from osgeo import gdal


def run(*args):
    subprocess.run([str(a) for a in args], check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--lon", type=float, default=-11.723002011373216)
    parser.add_argument("--lat", type=float, default=36.72083793102509)
    parser.add_argument("--zoom", type=float, default=9.2)
    parser.add_argument("--sigma", type=float, default=3, help="Display smoothing in z9 elevation pixels")
    parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[1] / "src/assets/share-bathymetry.png")
    args = parser.parse_args()
    if not (-179 <= args.lon <= 179 and -80 <= args.lat <= 80 and 8 <= args.zoom <= 12 and 0 < args.sigma <= 10):
        parser.error("Use longitude -179..179, latitude -80..80, zoom 8..12, sigma >0..10")
    gdal.UseExceptions()
    radius = 20037508.342789244
    span = 2 * radius / 512  # Seascape z9, 512-pixel Terrarium tiles
    x = (args.lon + 180) / 360
    y = (1 - math.asinh(math.tan(math.radians(args.lat))) / math.pi) / 2
    # Extra margin keeps the smoothing kernel and contours away from crop edges.
    dx, dy = 660 / (512 * 2**args.zoom), 375 / (512 * 2**args.zoom)
    bounds = [(x-dx)*2*radius-radius, radius-(y-dy)*2*radius,
              (x+dx)*2*radius-radius, radius-(y+dy)*2*radius]
    if bounds[0] < -radius or bounds[2] > radius:
        parser.error("The crop must not cross the antimeridian")
    xs = range(math.floor((bounds[0]+radius)/span), math.floor((bounds[2]+radius)/span)+1)
    ys = range(math.floor((radius-bounds[1])/span), math.floor((radius-bounds[3])/span)+1)
    with tempfile.TemporaryDirectory(prefix="og-bathymetry-") as directory:
        root = Path(directory)

        def tile(position):
            tx, ty = position
            source, dest = root / f"{tx}-{ty}.webp", root / f"{tx}-{ty}.tif"
            run("curl", "--retry", "2", "--max-time", "60", "-fsS",
                f"https://tiles.openwaters.io/seascape/9/{tx}/{ty}.webp", "-o", source)
            west, north = -radius+tx*span, radius-ty*span
            gdal.Translate(str(dest), str(source), outputSRS="EPSG:3857",
                           outputBounds=[west, north, west+span, north-span])
            return str(dest)

        with ThreadPoolExecutor(max_workers=6) as pool:
            files = list(pool.map(tile, [(tx, ty) for tx in xs for ty in ys]))
        mosaic = gdal.BuildVRT(str(root / "tiles.vrt"), files)
        crop = gdal.Translate("", mosaic, format="MEM", projWin=bounds)
        rgb = crop.ReadAsArray().astype(np.float32)
        depth = rgb[0]*256 + rgb[1] + rgb[2]/256 - 32768
        assert np.isfinite(depth).all() and np.any(depth < -100), "No valid bathymetry in crop"
        # Smooth one scalar surface, not individual lines that could move across neighbours.
        r = math.ceil(3*args.sigma)
        kernel = np.exp(-np.arange(-r, r+1, dtype=float)**2 / (2*args.sigma**2))
        kernel /= kernel.sum()
        for axis in (0, 1):
            depth = np.apply_along_axis(
                lambda row: np.convolve(np.pad(row, r, mode="edge"), kernel, mode="valid"), axis, depth)
        output = gdal.GetDriverByName("GTiff").Create(str(root / "smooth.tif"),
            crop.RasterXSize, crop.RasterYSize, 1, gdal.GDT_Float32)
        output.SetGeoTransform(crop.GetGeoTransform())
        output.SetProjection(crop.GetProjection())
        output.GetRasterBand(1).WriteArray(depth)
        output = None
        gdal.Translate(str(root / "fine.tif"), str(root / "smooth.tif"),
            width=crop.RasterXSize*5, height=crop.RasterYSize*5, resampleAlg="cubic")
        run("gdal_contour", "-q", "-i", "25", "-a", "depth", root / "fine.tif", root / "contours.gpkg")
        run("ogr2ogr", "-f", "GeoJSON", "-t_srs", "EPSG:4326", "-lco", "COORDINATE_PRECISION=7",
            root / "contours.json", root / "contours.gpkg")
        (root / "view.json").write_text(json.dumps({"center": [args.lon, args.lat], "zoom": args.zoom}))
        crop = mosaic = None
        args.output.parent.mkdir(parents=True, exist_ok=True)
        run("node", Path(__file__).with_name("og-bathymetry.mjs"), root, args.output.resolve())
        provenance = {"tiles": "https://tiles.openwaters.io/seascape/9/{x}/{y}.webp",
            "center": [args.lon, args.lat], "zoom": args.zoom, "sigma": args.sigma,
            "contourIntervalMetres": 25, "indexContourMetres": 100,
            "note": "Smoothed for illustration; not a navigational chart. Seascape source terms apply."}
        args.output.with_suffix(".json").write_text(json.dumps(provenance, indent=2) + "\n")
        print(args.output)


if __name__ == "__main__":
    main()
