#!/usr/bin/env python3
"""Bring in the item pictures idleworlds.com serves and we do not have.

The game publishes them for tool makers (patch .994, 2027-01-02): items.json gives
each item's icon_url, art-manifest.json each file's sha1. This takes every picture
that is a file of its own and belongs to an item we have no art for. Left alone: icons that
are cells of a sheet (our own atlases), and pictures the game lends from an item whose
art we have (borrow_art in build_icon_chunks.py does the same).

Writes assets/item-expansions/game-art/ and game_artwork_manifest.json. Run it again
whenever the game adds art, then tools/build_icon_chunks.py, and re-pin manifestUrl.
"""
from __future__ import annotations
import hashlib, io, json, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image
from atomic_write import replace_atomically
from build_icon_chunks import items_from, normalise_name, split_upgrade
from import_construction_icons import normalise
from import_raid_icons import png_bytes

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://idleworlds.com'
FOLDER = 'assets/item-expansions/game-art'
ATLAS = 'expansion:game-art'


def fetch(path: str) -> bytes:
    with urllib.request.urlopen(BASE + path, timeout=60) as reply:
        return reply.read()


def user_of(item: dict) -> str:
    """Gear art goes by base name (+1 to +4 share it), everything else by id."""
    return split_upgrade(item['name'])[0] if item['category'] == 'Equipment' else item['item_id']


def main(root: Path = ROOT) -> dict:
    items = {i['item_id']: i for i in items_from((root/'index.html').read_text(encoding='utf-8'))}
    shipped = next((root/'assets/icons/v2').glob('icon-manifest.*.json'))
    icons = json.loads(shipped.read_text(encoding='utf-8'))
    manifest_path = root/'game_artwork_manifest.json'
    before = json.loads(manifest_path.read_text(encoding='utf-8'))['items'] if manifest_path.exists() else []
    lacking = {user for entry in before for user in entry['used_by']}   # ours only through this tool

    def needs_art(item):
        if user_of(item) in lacking:
            return True
        if item['category'] != 'Equipment':
            return item['item_id'] in icons['borrowed']['items'] or item['item_id'] not in icons['items']['icons']
        key = normalise_name(user_of(item))
        return key in icons['borrowed']['gear'] or not (key in icons['gear']['icons'] or key in icons['gear']['aliases'])

    pictures: dict[str, list[dict]] = {}
    for row in json.loads(fetch('/items.json'))['items']:
        if row['item_id'] in items and row.get('icon_url') and not row.get('icon_sprite_position'):
            pictures.setdefault(row['icon_url'], []).append(items[row['item_id']])
    pictures = {url: users for url, users in sorted(pictures.items()) if all(map(needs_art, users))}
    if not pictures:
        return {'pictures': 0, 'users': 0}
    sha1 = {f['path']: f['sha1'] for f in json.loads(fetch('/art-manifest.json'))['files']}

    with ThreadPoolExecutor(8) as pool:
        downloads = list(pool.map(fetch, pictures))

    folder = root/FOLDER
    folder.mkdir(parents=True, exist_ok=True)
    columns = min(10, len(pictures))
    atlas = Image.new('RGBA', (columns*128, -(-len(pictures)//columns)*128))
    for old in folder.glob('*.png'):   # every file here is this tool's own
        old.unlink()
    entries = []
    for index, ((url, users), raw) in enumerate(zip(pictures.items(), downloads)):
        if hashlib.sha1(raw).hexdigest() != sha1[url]:
            raise ValueError('download does not match the art manifest: '+url)
        with Image.open(io.BytesIO(raw)) as picture:
            cell = picture.convert('RGBA') if picture.size == (128, 128) else normalise(io.BytesIO(raw))
        x, y = index % columns*128, index//columns*128
        atlas.paste(cell, (x, y))
        target = folder/(Path(url).stem+'.png')
        replace_atomically(target, png_bytes(cell))
        entries.append(dict(item_id=users[0]['item_id'], name=split_upgrade(users[0]['name'])[0], category=users[0]['category'],
                            path=target.relative_to(root).as_posix(), source_url=BASE+url, source_sha1=sha1[url],
                            atlas=ATLAS, index=index, x=x, y=y, used_by=list(dict.fromkeys(map(user_of, users)))))
    encoded = png_bytes(atlas)
    digest = hashlib.sha256(encoded).hexdigest()
    atlas_path = f'{FOLDER}/atlas.{digest[:12]}.png'
    replace_atomically(root/atlas_path, encoded)
    for entry in entries:
        entry['atlas_path'] = atlas_path
    data = dict(version=1, source=BASE+'/art-manifest.json', cell_size=128,
                atlases={ATLAS: dict(path=atlas_path, sha256_png=digest, width=atlas.width, height=atlas.height,
                                     columns=columns, rows=atlas.height//128, cell_count=len(entries))}, items=entries)
    replace_atomically(manifest_path, (json.dumps(data, ensure_ascii=False, indent=1)+'\n').encode('utf-8'))
    return {'pictures': len(entries), 'users': sum(len(e['used_by']) for e in entries)}


if __name__ == '__main__':
    print(json.dumps(main()))
