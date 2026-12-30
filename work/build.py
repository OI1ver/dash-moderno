from pathlib import Path
import base64,json
root=Path(__file__).resolve().parent
assets={name:'data:image/png;base64,'+base64.b64encode((root/'assets'/f'{name}.png').read_bytes()).decode() for name in ['wordmark','watermark','moderator']}
assets['messaging']={p.stem:'data:image/svg+xml;base64,'+base64.b64encode(p.read_bytes()).decode() for p in (root/'assets'/'messaging').glob('*.svg')}
script=(root/'skin.js').read_text().replace('__ASSETS__',json.dumps(assets)).replace('__STYLE__',json.dumps((root/'skin.css').read_text()))
header='''// ==UserScript==
// @name         Volute — Figma Dashboard Skin
// @namespace    local.volute.figma
// @version      0.1.61
// @updateURL    https://raw.githubusercontent.com/OI1ver/volute-dashboard-skin/main/volute-dashboard.meta.js
// @downloadURL  https://raw.githubusercontent.com/OI1ver/volute-dashboard-skin/main/volute-dashboard.user.js
// @description  Figma dashboard skin with iMessage-style support conversations and native reply controls.
// @match        https://dash.volute.games/*
// @grant        GM_registerMenuCommand
// @grant        GM_xmlhttpRequest
// @connect      users.roblox.com
// @connect      thumbnails.roblox.com
// @run-at       document-idle
// @noframes
// ==/UserScript==

'''
(root.parent/'volute-dashboard.user.js').write_text(header+script)
(root.parent/'volute-dashboard.meta.js').write_text(header)
