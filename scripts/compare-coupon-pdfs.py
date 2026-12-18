"""Read-only baseline verification and reproducible PDF pixel/text comparison.

Run with the bundled Python (pypdf/Pillow) and Poppler on PATH after the
Playwright capture. This never writes into either baseline directory.
"""
import hashlib
import json
import math
import re
import subprocess
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw
import pdfplumber
from pypdf import PdfReader, PdfWriter
from pypdf.generic import DecodedStreamObject, NameObject

ROOT = Path('.superpowers/grupo-5')
OUT = ROOT / 'subetapa-3/impressao'
RENDER = OUT / 'comparacao'
RENDER.mkdir(parents=True, exist_ok=True)


def render(pdf, label):
    prefix = RENDER / label
    subprocess.run(['pdftoppm', '-f', '1', '-singlefile', '-r', '96', '-png', str(pdf), str(prefix)], check=True, capture_output=True)
    return Image.open(prefix.with_suffix('.png')).convert('RGB')


def count(mask):
    return sum(mask.histogram()[1:])


def changed(a, b):
    difference = ImageChops.difference(a, b)
    r, g, blue = difference.split()
    return ImageChops.lighter(ImageChops.lighter(r, g), blue).point(lambda value: 255 if value else 0)


def text(reader):
    return '\n'.join(page.extract_text() or '' for page in reader.pages).rstrip()


def content_scale(reader):
    stream = reader.pages[0].get_contents().get_data()
    matches = re.findall(rb'([\d.]+) 0 0 \1 0 0 cm', stream)
    return matches[0] if matches else b'1'


def render_matching_scale(reader, before_scale, after_scale, label):
    """Normalize ONLY the PDF's uniform global fit for a diagnostic raster.

    The delivered PDF remains untouched. Raw pixel counts are also reported.
    """
    writer = PdfWriter()
    writer.append(reader)
    page = writer.pages[0]
    stream = page.get_contents().get_data()
    source = after_scale + b' 0 0 ' + after_scale + b' 0 0 cm'
    target = before_scale + b' 0 0 ' + before_scale + b' 0 0 cm'
    decoded = DecodedStreamObject()
    decoded.set_data(stream.replace(source, target))
    page[NameObject('/Contents')] = writer._add_object(decoded)
    path = RENDER / f'{label}-escala-normalizada.pdf'
    writer.write(path)
    return render(path, f'{label}-escala-normalizada')


baselines = {}
hash_checks = []
for paper, folder in [('letter', 'baseline-impressao'), ('a4', 'baseline-impressao-a4')]:
    manifest = json.loads((ROOT / folder / 'manifest.json').read_text(encoding='utf-8'))
    for entry in manifest['results']:
        baselines[(paper, entry['fixture'])] = (folder, entry)
        for file in entry['files']:
            actual = hashlib.sha256((ROOT / folder / file['file']).read_bytes()).hexdigest()
            assert actual == file['sha256'], f"Baseline alterada: {folder}/{file['file']}"
            hash_checks.append({'file': f"{folder}/{file['file']}", 'sha256': actual})

current = json.loads((OUT / 'manifest.json').read_text(encoding='utf-8'))
results = []
for entry in current['results']:
    for file in entry['files']:
        assert hashlib.sha256((OUT / file['file']).read_bytes()).hexdigest() == file['sha256']
    paper, fixture = entry['paper'], entry['fixture']
    folder, before = baselines[(paper, fixture)]
    old_pdf, new_pdf = PdfReader(ROOT / folder / before['pdf']), PdfReader(OUT / entry['pdf'])
    old_image = render(ROOT / folder / before['pdf'], f'{fixture}-{paper}-antes')
    new_image = render(OUT / entry['pdf'], f'{fixture}-{paper}-depois')
    assert old_image.size == new_image.size
    mask = changed(old_image, new_image)
    before_scale, after_scale = content_scale(old_pdf), content_scale(new_pdf)
    scale_ratio = float(before_scale) / float(after_scale)
    normalized = new_image if before_scale == after_scale else render_matching_scale(new_pdf, before_scale, after_scale, f'{fixture}-{paper}')
    normalized_mask = changed(old_image, normalized)
    width = math.ceil(before['couponBox']['width'] * scale_ratio)
    height = math.ceil(before['couponBox']['height'] * scale_ratio)
    inside = Image.new('L', old_image.size)
    draw = ImageDraw.Draw(inside)
    draw.rectangle((0, 0, width - 1, height - 1), fill=255)
    # Transparent rounded card corners reveal the corrected white page canvas.
    for x, y in [(0, 0), (width - 14, 0), (0, height - 14), (width - 14, height - 14)]:
        draw.rectangle((x, y, x + 13, y + 13), fill=0)
    content_diff = count(ImageChops.multiply(normalized_mask, inside))
    coupon_before = Image.open(ROOT / folder / before['png']).convert('RGB')
    coupon_after = Image.open(OUT / entry['png']).convert('RGB')
    assert coupon_before.size == coupon_after.size
    coupon_diff = changed(coupon_before, coupon_after)
    png_content_mask = Image.new('L', coupon_before.size, 255)
    png_draw = ImageDraw.Draw(png_content_mask)
    pw, ph = coupon_before.size
    for x, y in [(0, 0), (pw - 14, 0), (0, ph - 14), (pw - 14, ph - 14)]:
        png_draw.rectangle((x, y, x + 13, y + 13), fill=0)
    png_content_diff = count(ImageChops.multiply(coupon_diff, png_content_mask))
    # Compare all measured nodes, including font, line height, box and text.
    old_geometry = baselines[('a4', fixture)][1]['geometry']
    new_geometry = entry['geometry']
    geometry_differences = []
    for index, (a, b) in enumerate(zip(old_geometry, new_geometry)) if paper == 'a4' else []:
        for key in a:
            if key == 'className' and index == 0:
                continue  # The explicit print scope class is deliberately added.
            if a[key] != b[key]:
                geometry_differences.append({'node': index, 'property': key, 'before': a[key], 'after': b[key]})
    same_text = text(old_pdf) == text(new_pdf)
    with pdfplumber.open(ROOT / folder / before['pdf']) as document:
        before_chars = document.pages[0].chars
    with pdfplumber.open(OUT / entry['pdf']) as document:
        after_chars = document.pages[0].chars
    same_char_sequence = ''.join(c['text'] for c in before_chars) == ''.join(c['text'] for c in after_chars)
    same_fonts = [c['fontname'].split('+')[-1] for c in before_chars] == [c['fontname'].split('+')[-1] for c in after_chars]
    max_char_delta = max(abs(a[key] - b[key] * scale_ratio) for a, b in zip(before_chars, after_chars) for key in ['x0', 'x1', 'top', 'bottom', 'size'])
    result = {'fixture': fixture, 'paper': paper, 'pagesBefore': len(old_pdf.pages), 'pagesAfter': len(new_pdf.pages), 'baselinePageTextLengths': [len((p.extract_text() or '').strip()) for p in old_pdf.pages], 'textIdentical': same_text, 'firstPageSize': old_image.size, 'firstPageChangedPixels': count(mask), 'pdfScaleBefore': float(before_scale), 'pdfScaleAfter': float(after_scale), 'legacyFitPercent': 100 * scale_ratio, 'normalizedFirstPageChangedPixels': count(normalized_mask), 'normalizedContentChangedPixels': content_diff, 'couponPngChangedPixels': count(coupon_diff), 'couponPngContentChangedPixels': png_content_diff, 'couponBoxBefore': before['couponBox'], 'couponBoxAfter': entry['couponBox'], 'geometryDifferencesA4': geometry_differences, 'nodeCounts': [len(old_geometry), len(new_geometry)], 'explanation': 'Páginas finais sem texto removidas. Fundo externo e transparência dos cantos arredondados passam de creme para branco. Letter perde a redução automática legada de0,404304%; diferenças brutas e diagnóstico com escala igualada são registrados separadamente, sem alterar o PDF entregue. PNGs de conteúdo e geometria A4 conferem medidas/fontes/layout.'}
    results.append(result)
    result.update({'sameCharacterSequence': same_char_sequence, 'sameFonts': same_fonts, 'maxCharacterGeometryDeltaPointsAfterFitNormalization': max_char_delta})

report = {'baselineHashChecks': hash_checks, 'physicalPaper': 'Pendente por decisão do usuário; Letter/A4 são comparações técnicas.', 'rasterDpi': 96, 'results': results}
(OUT / 'comparacao.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
for item in results:
    print(json.dumps(item, ensure_ascii=False))
    assert item['pagesAfter'] == 1
    assert item['textIdentical']
    if item['paper'] == 'a4':
        assert item['normalizedContentChangedPixels'] == 0
    assert item['sameCharacterSequence'] and item['sameFonts']
    assert item['maxCharacterGeometryDeltaPointsAfterFitNormalization'] < 0.000001
    assert item['couponPngContentChangedPixels'] == 0
    assert item['geometryDifferencesA4'] == []
    assert item['nodeCounts'][0] == item['nodeCounts'][1]
print(f'PASS: {len(results)} comparações; {len(hash_checks)} hashes de baseline preservados.')

accounting = OUT / 'conciliacao-contador-a4.pdf'
assert len(PdfReader(accounting).pages) == 1
render(accounting, 'conciliacao-contador-a4')
screens = [f'cupom-tela-{width}.png' for width in [375, 1440]]
for file in screens:
    assert (ROOT / 'subetapa-3' / file).stat().st_size > 1000
manifest = {'locale': 'pt-BR', 'couponCases': len(results), 'baselineFilesVerified': len(hash_checks), 'printFiles': [r[key] for r in current['results'] for key in ['pdf', 'png']] + [accounting.name, 'comparacao/conciliacao-contador-a4.png'], 'screenCaptures': screens, 'comparison': 'impressao/comparacao.json', 'physicalPaper': 'Pendente por decisão do usuário'}
(ROOT / 'subetapa-3/manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
cards = []
for item, entry in zip(results, current['results']):
    folder, before = baselines[(item['paper'], item['fixture'])]
    cards.append(f'<article><h2>{item["fixture"]} · {item["paper"].upper()}</h2><p>{item["pagesBefore"]} → {item["pagesAfter"]} página(s) · texto idêntico · PNG conteúdo: {item["couponPngContentChangedPixels"]} pixels diferentes</p><p>Diferença bruta da primeira página: {item["firstPageChangedPixels"]} pixels (fundo e escala Letter documentados).</p><div class="pair"><a href="../{folder}/{before["pdf"]}"><img src="impressao/comparacao/{item["fixture"]}-{item["paper"]}-antes.png" alt="Antes">PDF antes</a><a href="impressao/{entry["pdf"]}"><img src="impressao/comparacao/{item["fixture"]}-{item["paper"]}-depois.png" alt="Depois">PDF depois</a></div></article>')
html = '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Grupo5 · Impressão</title><style>body{font:16px system-ui;background:#f7f3ee;color:#2b1b22;margin:24px}main{display:grid;gap:24px}article{padding:20px;background:white;border:1px solid #eadfd8;border-radius:12px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:16px}img{width:100%;border:1px solid #ddd}a{color:#8e3b58}h2{font-size:20px}</style><h1>Subetapa3 · Comparação de impressão</h1><p>Seis PDFs com uma página e texto idêntico. A4 preserva o conteúdo pixel a pixel. Letter perde a redução automática legada de 0,404304%; consulte comparacao.json. Papel físico pendente.</p><p><a href="impressao/comparacao.json">Métricas e hashes</a> · <a href="impressao/conciliacao-contador-a4.pdf">PDF do contador</a> · <a href="impressao/comparacao/conciliacao-contador-a4.png">PNG do contador</a></p><p>' + ' · '.join(f'<a href="{file}">{file}</a>' for file in screens) + '</p><main>' + ''.join(cards) + '</main></html>'
(ROOT / 'subetapa-3/index.html').write_text(html, encoding='utf-8')
