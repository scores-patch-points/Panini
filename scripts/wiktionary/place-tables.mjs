// place-tables.mjs — Wiktionary's own tables for {{place}}, as one dated file (place-tables.json) that place.mjs reads. Nothing in it is typed here: its two table modules are run as they stand, and what they hold is
// written down — short names for kinds of place, which kinds take "of" or "the", which names take "the", which are shown under another name. To renew it (needs `npm i fengari`, a Lua in JavaScript, in any folder):
//   node place-tables.mjs --lua <folder with node_modules> --placetypes <Module:place/placetypes> --locations <Module:place/locations> --date 2026-12-31 --out place-tables.json
// Wiktionary's text is CC BY-SA 4.0, and so is this file made from it.
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
const arg = (k) => process.argv[process.argv.indexOf(`--${k}`) + 1], need = createRequire(path.resolve(arg("lua"), "x.js")), { lua, lauxlib, lualib, to_luastring, to_jsstring } = need("fengari");
const L = lauxlib.luaL_newstate(); lualib.luaL_openlibs(L); let said = [];
lua.lua_pushcfunction(L, (S) => { said.push(to_jsstring(lua.lua_tostring(S, 1))); return 0; }); lua.lua_setglobal(L, to_luastring("say"));
const run = (code, name) => { if (lauxlib.luaL_loadbuffer(L, to_luastring(code), null, to_luastring(name)) || lua.lua_pcall(L, 0, 0, 0)) throw new Error(to_jsstring(lua.lua_tostring(L, -1))); };
// what the two modules ask of the rest of Wiktionary, in the little they need of it
run(`
local function strip(s) return (s:gsub("%[%[[^%[%]|]*|([^%[%]]*)%]%]", "%1"):gsub("%[%[([^%[%]]*)%]%]", "%1")) end
local mods = {}
mods["Module:table"] = { contains = function(t, x) for _, v in ipairs(t) do if v == x then return true end end return false end, extend = function(a, b) for _, v in ipairs(b) do a[#a + 1] = v end return a end }
mods["Module:links"] = { remove_links = strip }
mods["Module:string utilities"] = { lower = string.lower, ucfirst = function(s) return (s:gsub("^%l", string.upper)) end, match = string.match, split = function(s, sep) local o = {} for x in (s .. sep):gmatch("(.-)" .. sep) do o[#o + 1] = x end return o end }
mods["Module:debug/track"] = function() end
mw = { dumpObject = function(x) return tostring(x) end, log = function() end, ustring = string, loadData = function(n) return require(n) end }
unpack = unpack or table.unpack
local was = require
function require(n) return mods[n] or was(n) end
function give(n, f) mods[n] = f() end
strip_links = strip
`, "stubs");
for (const [name, file] of [["Module:place/locations", "locations"], ["Module:place/placetypes", "placetypes"]]) { const src = fs.readFileSync(arg(file), "utf8"); run(`give(${JSON.stringify(name)}, function() ${src}\n end)`, name); }
run(`
local P, G = require("Module:place/placetypes"), require("Module:place/locations")
local function q(x) if type(x) == "table" then local o = {} if x[1] ~= nil then for _, v in ipairs(x) do o[#o + 1] = q(v) end return "[" .. table.concat(o, ",") .. "]" end
  for k, v in pairs(x) do o[#o + 1] = q(tostring(k)) .. ":" .. q(v) end return "{" .. table.concat(o, ",") .. "}" end
  if type(x) == "string" then return '"' .. x:gsub('[%c"\\\\]', function(c) return ("\\\\u%04x"):format(c:byte()) end) .. '"' end return tostring(x) end
_G.q = q
for a, b in pairs(P.placetype_aliases) do say(q({ "alias", a, b })) end
for k, v in pairs(P.placetype_qualifiers) do local shown, art = v, nil if type(v) == "table" then shown, art = v.link, v.article end
  say(q({ "qual", k, { shown = type(shown) == "string" and strip_links(shown) or nil, art = art } })) end
for k, v in pairs(P.former_qualifiers) do say(q({ "former", k, v })) end
for k, v in pairs(P.qualifier_to_placetype_equivs) do say(q({ "as", k, v })) end
for t, by in pairs(P.placename_article) do for n, art in pairs(by) do say(q({ "the", t, n })) end end
for t, L in pairs(P.placename_the_re) do say(q({ "re", t, L })) end
for t, d in pairs(P.placetype_data) do if not t:find("!$") and t ~= "*" then
  local o = { prep = d.preposition, fall = d.fallback, class = d.class, former = d.former_type, was = d.inherently_former, the = d.entry_placetype_use_the, art = d.entry_placetype_indefinite_article, held = d.holonym_use_the, at = d.affix_type, affix = d.affix, prefix = d.prefix, suffix = d.suffix, no = d.no_affix_strings, plural = d.plural }
  if type(d.link) == "string" and d.link:find("%[%[") then o.shown = strip_links(d.link) end
  if type(d.plural_link) == "string" then o.shownAll = strip_links(d.plural_link) end
  say(q({ "type", t, o }))
  if d.display_handler then local probe = strip_links(d.display_handler(t, "Zzz")) say(q({ "shows", t, probe }))
    for _, g in ipairs(G.locations) do for key, spec in pairs(g.data) do for _, n in ipairs({ G.key_to_placename(g, key) }) do n = strip_links(n)
      for _, name in ipairs({ n, (n:gsub(" [^ ]+$", "")), (n:gsub("^[^ ]+ ", "")) }) do local s = strip_links(d.display_handler(t, name)) say(q({ "shown", t, name, s })) end end end end end
end end
for _, g in ipairs(G.locations) do for key, spec in pairs(g.data) do
  local to = spec.alias_of and g.data[spec.alias_of] or spec
  local kinds = spec.placetype or to.placetype or g.default_placetype if type(kinds) ~= "table" then kinds = { kinds } end
  local the = spec.the if the == nil then the = g.default_the end
  local full, short = G.key_to_placename(g, key) local shown
  if spec.alias_of and spec.display then local f, s = G.key_to_placename(g, spec.display == true and spec.alias_of or spec.display) shown = spec.display_as_full and f or s end
  for _, n in ipairs({ full, short }) do if G.placename_to_key(g, n) == key then for _, k in ipairs(kinds) do
    if the then say(q({ "the", k, n })) end if shown and shown ~= n then say(q({ "name", k, n, shown })) end end end end
end end
`, "tables");
const T = { from: `Wiktionary, Module:place/placetypes and Module:place/locations, ${arg("date")}; CC BY-SA 4.0`, alias: {}, qual: {}, former: {}, as: {}, type: {}, shows: {}, shown: {}, the: {}, re: {}, name: {} };
const rows = said.map((x) => JSON.parse(x)), sorted = (o) => (o && typeof o === "object" && !Array.isArray(o) ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, sorted(o[k])])) : Array.isArray(o) ? o : o);
for (const [kind, a, b, c] of rows) { if (kind === "the") (T.the[a] ??= new Set()).add(b); else if (kind === "name") (T.name[a] ??= {})[b] = c; else if (kind === "shown") { const by = T.shows[a] ?? "Zzz"; if (c !== by.replace("Zzz", b)) (T.shown[a] ??= {})[b] = c; } else T[kind][a] = b; }
for (const k of Object.keys(T.the)) T.the[k] = [...T.the[k]].sort();
fs.writeFileSync(arg("out"), JSON.stringify(sorted(T)).replace(/("(?:alias|qual|former|as|type|shows|shown|the|re|name)":\{)/g, "\n$1") + "\n"); console.log(Object.entries(T).map(([k, v]) => `${k} ${Object.keys(v).length}`).join(", "), fs.statSync(arg("out")).size);
