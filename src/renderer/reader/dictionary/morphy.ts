// ==LICENSE-BEGIN==
// Copyright 2017 European Digital Reading Lab. All rights reserved.
// Licensed to the Readium Foundation under one or more contributor license agreements.
// Use of this source code is governed by a BSD-style license
// that can be found in the LICENSE file exposed on Github (readium) in the project repository.
// ==LICENSE-END==

// Word normalisation and WordNet "morphy" base-form candidates for the dictionary popup.

const MAX_WORD_LENGTH = 40;

// returns the lookup key for a selection, or undefined when it is not a single word
export const normalizeWord = (selection: string | undefined): string | undefined => {
    if (!selection) {
        return undefined;
    }
    const trimmed = selection.trim();
    if (!trimmed || /\s/.test(trimmed) || trimmed.length > MAX_WORD_LENGTH) {
        return undefined;
    }
    const word = trimmed
        .replace(/[‘’ʼ]/g, "'")
        .replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "")
        .replace(/'s$/i, "")
        .toLowerCase()
        .normalize("NFD").replace(/\p{M}/gu, ""); // café -> cafe
    return /^[a-z][a-z'-]*$/.test(word) ? word : undefined;
};

// WordNet detachment rules (morphy), per part of speech
const SUFFIX_RULES: Array<[string, string]> = [
    // nouns
    ["s", ""], ["ses", "s"], ["xes", "x"], ["zes", "z"], ["ches", "ch"], ["shes", "sh"], ["men", "man"], ["ies", "y"],
    // verbs
    ["es", "e"], ["es", ""], ["ed", "e"], ["ed", ""], ["ing", "e"], ["ing", ""],
    // adjectives
    ["er", ""], ["est", ""], ["er", "e"], ["est", "e"],
];

// candidate base forms, most specific first; the word itself is always first
export const candidateLemmas = (word: string, exceptions: Record<string, string[]>): string[] => {
    const out: string[] = [word];
    const add = (candidate: string) => {
        if (candidate.length > 1 && !out.includes(candidate)) {
            out.push(candidate);
        }
    };
    for (const base of exceptions[word] ?? []) {
        add(base);
    }
    for (const [suffix, replacement] of SUFFIX_RULES) {
        if (word.length > suffix.length + 1 && word.endsWith(suffix)) {
            const stem = word.slice(0, -suffix.length) + replacement;
            add(stem);
            // running -> runn -> run, stopped -> stopp -> stop
            if (!replacement && /([b-df-hj-np-tv-z])\1$/.test(stem)) {
                add(stem.slice(0, -1));
            }
        }
    }
    return out;
};
