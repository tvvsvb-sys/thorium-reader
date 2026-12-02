// Builds the offline English dictionary used by the reader's dictionary popup.
//
// Inputs (downloaded once, parsed as plain text, never executed):
//   - WordNet 3.1 database files (npm package `wordnet-db`, folder `dict/`)
//   - WordNet exception lists as published in `wink-lexicon` (MIT): src/wn-{verb,noun,adjective}-exceptions.js
//
// Output: external-assets/dictionary/en/
//   <first letter>.json.gz   { "run": { "v": [["definition", "example"], ...], "n": [...] }, ... }
//   exceptions.json.gz       { "ran": ["run"], "mice": ["mouse"], ... }
//   LICENSE-wordnet.txt, LICENSE-wink-lexicon.txt
//
// Usage: node scripts/build-dictionary.mjs <wordnet-db>/dict <wink-lexicon>/src [<wordnet LICENSE>] [<wink LICENSE>]

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const [wordnetDir, winkSrcDir, wordnetLicense, winkLicense] = process.argv.slice(2);
if (!wordnetDir || !winkSrcDir) {
    console.error("usage: node scripts/build-dictionary.mjs <wordnet dict dir> <wink-lexicon src dir> [wordnet LICENSE] [wink LICENSE]");
    process.exit(1);
}
const outDir = path.join("external-assets", "dictionary", "en");
fs.mkdirSync(outDir, { recursive: true });

const POS_FILES = [["noun", "n"], ["verb", "v"], ["adj", "a"], ["adv", "r"]];
const MAX_SENSES_PER_POS = 6;
const isSingleWord = (lemma) => /^[a-z][a-z'-]*$/.test(lemma);

const glossOf = (gloss) => {
    const [definition, ...rest] = gloss.split(/;\s*(?=")/);
    const example = rest.map((x) => x.trim()).find((x) => x.startsWith("\""));
    return example ? [definition.trim(), example.replace(/^"|"[;\s]*$/g, "")] : [definition.trim()];
};

const entries = new Map(); // lemma -> { n: [...], v: [...], ... }
for (const [file, pos] of POS_FILES) {
    const glosses = new Map();
    for (const line of fs.readFileSync(path.join(wordnetDir, `data.${file}`), "utf8").split("\n")) {
        if (!line || line.startsWith("  ")) continue; // licence header
        const bar = line.indexOf(" | ");
        if (bar < 0) continue;
        glosses.set(line.slice(0, 8), line.slice(bar + 3).trim());
    }
    for (const line of fs.readFileSync(path.join(wordnetDir, `index.${file}`), "utf8").split("\n")) {
        if (!line || line.startsWith("  ")) continue;
        const fields = line.trim().split(/\s+/);
        const lemma = fields[0];
        if (!isSingleWord(lemma)) continue;
        const synsetCount = parseInt(fields[2], 10);
        const offsets = fields.slice(fields.length - synsetCount);
        const senses = [];
        for (const offset of offsets) {
            const gloss = glosses.get(offset);
            if (!gloss) continue;
            const sense = glossOf(gloss);
            if (!senses.some((s) => s[0] === sense[0])) senses.push(sense);
            if (senses.length >= MAX_SENSES_PER_POS) break;
        }
        if (!senses.length) continue;
        if (!entries.has(lemma)) entries.set(lemma, {});
        entries.get(lemma)[pos] = senses;
    }
}

// exceptions: lines like  const run = 'run';  exceptions.ran = run;  exceptions[ 'o\'er' ] = over;
const exceptions = {};
for (const kind of ["verb", "noun", "adjective"]) {
    const text = fs.readFileSync(path.join(winkSrcDir, `wn-${kind}-exceptions.js`), "utf8");
    const consts = new Map();
    for (const m of text.matchAll(/^const\s+([A-Za-z_$][\w$]*)\s*=\s*'((?:[^'\\]|\\.)*)'\s*;/gm)) {
        consts.set(m[1], m[2].replace(/\\'/g, "'"));
    }
    for (const m of text.matchAll(/^exceptions(?:\.([A-Za-z_$][\w$]*)|\[\s*'((?:[^'\\]|\\.)*)'\s*\])\s*=\s*([A-Za-z_$][\w$]*)\s*;/gm)) {
        const form = (m[1] ?? m[2]).replace(/\\'/g, "'");
        const base = consts.get(m[3]);
        if (!base || !isSingleWord(form) || !isSingleWord(base) || !entries.has(base)) continue;
        exceptions[form] ??= [];
        if (!exceptions[form].includes(base)) exceptions[form].push(base);
    }
}

const shards = new Map();
for (const [lemma, entry] of [...entries].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const key = /^[a-z]/.test(lemma) ? lemma[0] : "_";
    if (!shards.has(key)) shards.set(key, {});
    shards.get(key)[lemma] = entry;
}
let total = 0;
const write = (name, data) => {
    const buf = zlib.gzipSync(Buffer.from(JSON.stringify(data)), { level: 9 });
    fs.writeFileSync(path.join(outDir, name), buf);
    total += buf.length;
};
for (const [key, data] of shards) write(`${key}.json.gz`, data);
write("exceptions.json.gz", exceptions);
if (wordnetLicense) fs.copyFileSync(wordnetLicense, path.join(outDir, "LICENSE-wordnet.txt"));
if (winkLicense) fs.copyFileSync(winkLicense, path.join(outDir, "LICENSE-wink-lexicon.txt"));
console.log(`words: ${entries.size}, irregular forms: ${Object.keys(exceptions).length}, shards: ${shards.size}, total gzip: ${(total / 1048576).toFixed(1)} MB`);
