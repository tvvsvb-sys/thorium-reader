// ==LICENSE-BEGIN==
// Copyright 2017 European Digital Reading Lab. All rights reserved.
// Licensed to the Readium Foundation under one or more contributor license agreements.
// Use of this source code is governed by a BSD-style license
// that can be found in the LICENSE file exposed on Github (readium) in the project repository.
// ==LICENSE-END==

// Offline English dictionary (WordNet 3.1), see scripts/build-dictionary.mjs.
// Data ships in external-assets/dictionary/en next to index_reader.html (inside app.asar when packaged).
// Read with Node fs (the reader window has nodeIntegration): fetch() does not support the filex: scheme.

import * as fs from "node:fs";
import * as path from "node:path";
import { promisify } from "node:util";
import * as zlib from "node:zlib";

import { candidateLemmas, normalizeWord } from "./morphy";

const gunzip = promisify(zlib.gunzip);

export type TPartOfSpeech = "n" | "v" | "a" | "r";
export type TSense = [definition: string, example?: string];
export type TEntry = Partial<Record<TPartOfSpeech, TSense[]>>;
export interface IDictionaryResult {
    lemma: string;
    entry: TEntry;
}

// dist folder = folder of index_reader.html (filex:// path is percent-encoded, "//C:/..." on Windows)
const dataDir = (): string => {
    let p = decodeURIComponent(window.location.pathname.replace(/^\/\//, "/"));
    if (/^\/[A-Za-z]:/.test(p)) {
        p = p.slice(1);
    }
    return path.join(path.dirname(p), "external-assets", "dictionary", "en");
};
const MAX_LEMMAS = 2;

const _cache = new Map<string, Promise<Record<string, any>>>();

const loadJsonGz = (name: string): Promise<Record<string, any>> => {
    if (!_cache.has(name)) {
        const p = (async () => {
            const buf = await fs.promises.readFile(path.join(dataDir(), name));
            return JSON.parse((await gunzip(buf)).toString("utf8"));
        })();
        p.catch(() => _cache.delete(name)); // allow a retry later
        _cache.set(name, p);
    }
    return _cache.get(name);
};

const shardName = (lemma: string) => `${/^[a-z]/.test(lemma) ? lemma[0] : "_"}.json.gz`;

// definitions for a selected word (or undefined when the selection is not a single word)
export async function lookupWord(selection: string | undefined): Promise<{ word: string, results: IDictionaryResult[] } | undefined> {
    const word = normalizeWord(selection);
    if (!word) {
        return undefined;
    }
    const exceptions = await loadJsonGz("exceptions.json.gz") as Record<string, string[]>;
    const found: IDictionaryResult[] = [];
    for (const lemma of candidateLemmas(word, exceptions)) {
        const shard = await loadJsonGz(shardName(lemma)) as Record<string, TEntry>;
        if (Object.prototype.hasOwnProperty.call(shard, lemma)) {
            found.push({ lemma, entry: shard[lemma] });
        }
    }
    // the most common meaning first: "clocks" (a rare plant name) must not hide "clock"
    const senseCount = (r: IDictionaryResult) => Object.values(r.entry).reduce((n, senses) => n + senses.length, 0);
    const results = found
        .map((r, order) => ({ r, order, n: senseCount(r) }))
        .sort((a, b) => b.n - a.n || a.order - b.order)
        .slice(0, MAX_LEMMAS)
        .map(({ r }) => r);
    return { word, results };
}
